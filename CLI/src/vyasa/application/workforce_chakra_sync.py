"""Opt-in sync between Vyasa's local workforce and a configured Chakra CLI."""
from __future__ import annotations

import hashlib
import json
import sqlite3
from collections.abc import Callable

from vyasa.adapters.chakra.client import call_chakra, chakra_command
from vyasa.application import workforce, workforce_bundle
from vyasa.application import workforce_files as files
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import MAX_NAME, _text

SYNC_SCHEMA = 25


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def ready(connection: sqlite3.Connection | None) -> bool:
    return connection is not None and connection.execute("PRAGMA user_version").fetchone()[0] >= SYNC_SCHEMA


def _record_hash(obj: dict) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def chakra_status(environ, root: str, connection: sqlite3.Connection | None, scope_id: object) -> dict:
    sid = files.safe_id(scope_id)
    if not files.scope_file(environ, root, sid).is_file():
        raise _bad("no scope has that id")

    configured = chakra_command(environ) is not None
    exported = workforce_bundle.export_bundle(environ, root, connection, sid)
    run_ids = [r["run_id"] for r in exported["worklog"]]

    last_synced_at: str | None = None
    synced_runs: set[str] = set()
    if ready(connection) and connection is not None:
        row = connection.execute(
            "SELECT MAX(synced_at) FROM workforce_chakra_sync WHERE root = ? AND scope_id = ?",
            (str(root), sid),
        ).fetchone()
        last_synced_at = row[0] if row else None
        synced_rows = connection.execute(
            "SELECT record_id FROM workforce_chakra_sync WHERE root = ? AND scope_id = ? AND record_kind = 'run'",
            (str(root), sid),
        ).fetchall()
        synced_runs = {r[0] for r in synced_rows}

    pending_runs = sum(1 for rid in run_ids if rid not in synced_runs)
    return {
        "configured": configured,
        "scope_id": sid,
        "last_synced_at": last_synced_at,
        "pending_runs": pending_runs,
    }


def chakra_push(environ, root: str, connection: sqlite3.Connection, scope_id: object, app_id: object,
                *, transport: Callable | None = None) -> dict:
    if not ready(connection):
        raise _bad("the index is not ready for Chakra sync")
    sid = files.safe_id(scope_id)
    app = _text(app_id, "app_id", MAX_NAME)
    exported = workforce_bundle.export_bundle(environ, root, connection, sid)

    existing = {
        (r["record_kind"], r["record_id"]): r["remote_hash"]
        for r in connection.execute(
            "SELECT record_kind, record_id, remote_hash FROM workforce_chakra_sync WHERE root = ? AND scope_id = ?",
            (str(root), sid),
        ).fetchall()
    }

    def _unsynced(kind: str, items: list[dict], id_key: str) -> list[dict]:
        out = []
        for item in items:
            rid = str(item[id_key])
            h = _record_hash(item)
            if existing.get((kind, rid)) != h:
                out.append(item)
        return out

    delta = {
        "schema_version": exported["schema_version"],
        "app_id": app,
        "scope": exported["scope"],
        "divisions": _unsynced("division", exported["divisions"], "id"),
        "role_templates": _unsynced("role", exported["role_templates"], "id"),
        "task_templates": _unsynced("task_template", exported["task_templates"], "id"),
        "workflows": _unsynced("workflow", exported["workflows"], "id"),
        "virtual_employees": _unsynced("employee", exported["virtual_employees"], "id"),
        "projects": _unsynced("project", exported["projects"], "project_id"),
        "sprints": _unsynced("sprint", exported["sprints"], "sprint_id"),
        "tasks": _unsynced("task", exported["tasks"], "task_id"),
        "worklog": _unsynced("run", exported["worklog"], "run_id"),
    }

    sender = transport or (lambda g, c, p: call_chakra(environ, g, c, p))
    sender("studio", "bundle-push", delta)

    now = workforce._now()
    to_upsert: list[tuple[str, str, str, str, str, str]] = []
    for kind, items, id_key in (
        ("division", delta["divisions"], "id"),
        ("role", delta["role_templates"], "id"),
        ("task_template", delta["task_templates"], "id"),
        ("workflow", delta["workflows"], "id"),
        ("employee", delta["virtual_employees"], "id"),
        ("project", delta["projects"], "project_id"),
        ("sprint", delta["sprints"], "sprint_id"),
        ("task", delta["tasks"], "task_id"),
        ("run", delta["worklog"], "run_id"),
    ):
        for item in items:
            to_upsert.append((str(root), sid, kind, str(item[id_key]), _record_hash(item), now))

    connection.executemany(
        "INSERT INTO workforce_chakra_sync (root, scope_id, record_kind, record_id, remote_hash, synced_at)"
        " VALUES (?, ?, ?, ?, ?, ?)"
        " ON CONFLICT (root, scope_id, record_kind, record_id) DO UPDATE SET"
        " remote_hash = excluded.remote_hash, synced_at = excluded.synced_at",
        to_upsert,
    )

    return {
        "pushed": {
            "definitions": len(delta["divisions"]) + len(delta["role_templates"]) + len(delta["task_templates"]) + len(delta["workflows"]),
            "employees": len(delta["virtual_employees"]),
            "projects": len(delta["projects"]),
            "sprints": len(delta["sprints"]),
            "tasks": len(delta["tasks"]),
            "runs": len(delta["worklog"]),
        },
        "synced_at": now,
    }


def chakra_pull(environ, root: str, connection: sqlite3.Connection, scope_id: object, app_id: object,
                *, transport: Callable | None = None) -> dict:
    if not ready(connection):
        raise _bad("the index is not ready for Chakra sync")
    sid = files.safe_id(scope_id)
    app = _text(app_id, "app_id", MAX_NAME)
    sender = transport or (lambda g, c, p: call_chakra(environ, g, c, p))
    remote = sender("studio", "bundle-pull", {"app_id": app, "scope_id": sid})
    imported = workforce_bundle.import_bundle(environ, root, connection, remote)
    return {**imported, "synced_at": workforce._now()}
