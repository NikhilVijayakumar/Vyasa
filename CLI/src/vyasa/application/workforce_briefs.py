"""Local workforce briefs, runs, and work records.

Assembles bounded, reproducible briefs from local sources without launching an agent or writing
any repository file. Agent submissions are validated and stored as untrusted data.
"""
from __future__ import annotations

import json
import os
import sqlite3
import uuid
from pathlib import Path

from vyasa.application import skills as skill_store
from vyasa.application import workforce, workforce_employees, workforce_planning
from vyasa.application import workforce_files as files
from vyasa.application.configuration.workspace import data_directory
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import validate_task
from vyasa.domain.workforce_plan import is_human_assignee
from vyasa.domain.workforce_brief import (
    PER_SOURCE_CAP,
    RUN_CLOSED,
    assemble_brief,
    validate_harness,
    validate_openspec_change,
    validate_submission,
)

BRIEFS_SCHEMA = 23
MAX_READ_BYTES = PER_SOURCE_CAP + 4096


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def ready(connection: sqlite3.Connection | None) -> bool:
    """False for no index or one older than migration 0023 (a read never migrates)."""
    return connection is not None and connection.execute("PRAGMA user_version").fetchone()[0] >= BRIEFS_SCHEMA


def _read_bounded_text(path: Path) -> tuple[str | None, str | None]:
    """Read a text file boundedly without executing it; returns ``(text, reason)``."""
    if not path.exists():
        return None, "not_found"
    if not path.is_file():
        return None, "not_a_file"
    try:
        with path.open("rb") as handle:
            raw = handle.read(MAX_READ_BYTES)
    except OSError:
        return None, "unreadable"
    if b"\x00" in raw:
        return None, "not_text"
    try:
        return raw.decode("utf-8"), None
    except UnicodeDecodeError:
        return None, "not_text"


def _resolve_safe_knowledge(rel: str, ws_root: Path, data_root: Path) -> tuple[Path | None, str | None]:
    """Resolve relative knowledge path against ``ws_root`` then ``data_root``."""
    if os.path.isabs(rel) or any(part == ".." for part in Path(rel).parts):
        return None, "unsafe_path"
    for base in (ws_root, data_root):
        raw_target = base / rel
        if os.path.lexists(raw_target):
            try:
                resolved = raw_target.resolve()
            except OSError:
                return None, "unreadable"
            if not resolved.is_relative_to(ws_root) and not resolved.is_relative_to(data_root):
                return None, "unsafe_path"
            return resolved, None
    return None, "not_found"


def _format_employee(emp: dict) -> str:
    lines = [
        f"id: {emp['id']}",
        f"name: {emp['name']}",
        f"role_id: {emp['role_id']}",
        f"team_id: {emp['team_id']}",
        f"status: {emp['status']}",
        f"reports_to: {emp['reports_to'] or 'none'}",
        f"goal: {emp['goal']}",
        f"backstory: {emp['backstory']}",
    ]
    return "\n".join(lines)


def _format_task_template(tmpl: dict) -> str:
    lines = [
        f"id: {tmpl['id']}",
        f"role_id: {tmpl['role_id']}",
        f"kind: {tmpl['kind']}",
        f"stage: {tmpl['stage_ref']['team_id']}#{tmpl['stage_ref']['position']}",
        f"objective: {tmpl['objective']}",
        f"input: {tmpl['input']}",
        f"output_schema: {tmpl['output_schema']}",
        "acceptance_criteria:",
    ] + [f"- {c}" for c in tmpl["acceptance_criteria"]]
    return "\n".join(lines)


def _format_skill(skill: dict) -> str:
    lines = [
        f"id: {skill['id']}",
        f"title: {skill['title']}",
        f"description: {skill['description']}",
        "",
        skill["instructions"],
    ]
    for item in skill.get("files", []):
        lines += ["", f"### file: {item['path']}", item["content"]]
    return "\n".join(lines)


def _openspec_entries(root: str, change_id: str) -> list[dict]:
    ws_root = Path(root).resolve()
    changes_root = (ws_root / "openspec" / "changes").resolve()
    change_dir = (changes_root / change_id).resolve()
    if not change_dir.is_relative_to(changes_root) or not change_dir.is_dir():
        raise _bad(f"openspec_change does not exist: {change_id}")

    ordered: list[str] = ["proposal.md", "design.md", "tasks.md"]
    specs_dir = change_dir / "specs"
    if specs_dir.is_dir():
        spec_files = sorted(
            p.relative_to(change_dir).as_posix()
            for p in specs_dir.rglob("*.md")
        )
        ordered.extend(spec_files)

    entries: list[dict] = []
    for rel in ordered:
        raw_target = change_dir / rel
        if os.path.lexists(raw_target):
            try:
                resolved = raw_target.resolve()
            except OSError:
                entries.append({"kind": "openspec", "source": f"{change_id}/{rel}", "text": None, "reason": "unreadable"})
                continue
            if not resolved.is_relative_to(change_dir):
                entries.append({"kind": "openspec", "source": f"{change_id}/{rel}", "text": None, "reason": "unsafe_path"})
                continue
            text, reason = _read_bounded_text(resolved)
            entries.append({"kind": "openspec", "source": f"{change_id}/{rel}", "text": text, "reason": reason})
        else:
            entries.append({"kind": "openspec", "source": f"{change_id}/{rel}", "text": None, "reason": "not_found"})
    return entries


def brief_task(environ, root: str, connection: sqlite3.Connection | None, task_id: object,
               openspec_change: object = None, *, strict_run_start: bool = False) -> dict:
    if not ready(connection) or not isinstance(task_id, str) or not task_id.strip():
        raise _bad("no task has that id")
    assert connection is not None
    task = connection.execute(
        "SELECT * FROM workforce_tasks WHERE root = ? AND task_id = ?",
        (str(root), task_id.strip()),
    ).fetchone()
    if task is None:
        raise _bad("no task has that id")
    project = connection.execute(
        "SELECT * FROM workforce_projects WHERE project_id = ?",
        (task["project_id"],),
    ).fetchone()
    if project is None:
        raise _bad("the task's project does not exist")

    change_id = validate_openspec_change(openspec_change)
    entries: list[dict] = []

    # 1. Employee (or human)
    emp: dict | None = None
    if is_human_assignee(task["assignee_id"]):
        entries.append({"kind": "employee", "source": task["assignee_id"], "text": f"id: {task['assignee_id']}\ntype: human\nstatus: active", "reason": None})
    else:
        try:
            emp = workforce_employees.get_employee(environ, root, task["assignee_id"])
        except IndexStoreError as error:
            if strict_run_start:
                raise _bad(f"assignee {task['assignee_id']} cannot be read: {error}")
            entries.append({"kind": "employee", "source": task["assignee_id"], "text": None, "reason": "not_found"})
        else:
            if strict_run_start and emp["status"] != "active":
                raise _bad(f"assignee {emp['id']} is retired")
            entries.append({"kind": "employee", "source": emp["id"], "text": _format_employee(emp), "reason": None})

    # 2. Task template
    tmpl: dict | None = None
    tmpl_path = files.record_file(environ, root, project["scope_id"], "task", task["task_template_id"])
    try:
        if not tmpl_path.is_file():
            raise ValueError("missing")
        tmpl = validate_task(files.parse(tmpl_path.read_bytes(), "task"))
    except (OSError, ValueError, IndexStoreError):
        if strict_run_start:
            raise _bad(f"task template {task['task_template_id']} is missing or unreadable")
        entries.append({"kind": "task_template", "source": task["task_template_id"], "text": None, "reason": "not_found"})
    else:
        entries.append({"kind": "task_template", "source": tmpl["id"], "text": _format_task_template(tmpl), "reason": None})

    # 3. Skills (task template skills then employee skills, deduplicated)
    skill_ids: list[str] = []
    for sid in (tmpl["skills"] if tmpl else []) + (emp["skills"] if emp else []):
        if sid not in skill_ids:
            skill_ids.append(sid)
    for sid in skill_ids:
        try:
            skill = skill_store.get_skill(environ, root, sid)
        except IndexStoreError:
            entries.append({"kind": "skill", "source": sid, "text": None, "reason": "not_found"})
        else:
            entries.append({"kind": "skill", "source": sid, "text": _format_skill(skill), "reason": None})

    # 4. Knowledge files
    ws_root = Path(root).resolve()
    data_root = data_directory(environ).resolve()
    for rel in (emp["knowledge_paths"] if emp else []):
        resolved, err = _resolve_safe_knowledge(rel, ws_root, data_root)
        if err is not None:
            entries.append({"kind": "knowledge", "source": rel, "text": None, "reason": err})
        else:
            assert resolved is not None
            text, read_err = _read_bounded_text(resolved)
            entries.append({"kind": "knowledge", "source": rel, "text": text, "reason": read_err})

    # 5. OpenSpec context
    if change_id is not None:
        entries.extend(_openspec_entries(root, change_id))

    # 6. Earlier outputs (in task's depends_on order)
    for dep_id in json.loads(task["depends_on"]):
        row = connection.execute(
            "SELECT output FROM workforce_runs WHERE task_id = ? AND state = 'submitted'"
            " ORDER BY submitted_at DESC, rowid DESC LIMIT 1",
            (dep_id,),
        ).fetchone()
        if row is None or not row["output"]:
            entries.append({"kind": "earlier_output", "source": dep_id, "text": None, "reason": "no_submitted_run"})
        else:
            entries.append({"kind": "earlier_output", "source": dep_id, "text": row["output"], "reason": None})

    assembled = assemble_brief(entries)
    return {
        "task_id": task["task_id"],
        "project_id": task["project_id"],
        "employee_id": task["assignee_id"],
        **assembled,
    }


def start_run(environ, root: str, connection: sqlite3.Connection, task_id: object, harness: object,
              openspec_change: object = None) -> dict:
    if not ready(connection) or not isinstance(task_id, str) or not task_id.strip():
        raise _bad("no task has that id")
    clean_harness = validate_harness(harness)
    change_id = validate_openspec_change(openspec_change)
    tid = task_id.strip()

    task = connection.execute("SELECT * FROM workforce_tasks WHERE root = ? AND task_id = ?", (str(root), tid)).fetchone()
    if task is None:
        raise _bad("no task has that id")
    if task["status"] == "done":
        raise _bad(f"task {tid} is already done")

    running = connection.execute(
        "SELECT run_id FROM workforce_runs WHERE task_id = ? AND state = 'running'", (tid,)
    ).fetchone()
    if running is not None:
        raise _bad(f"task {tid} already has a running run: {running['run_id']}")

    for dep_id in json.loads(task["depends_on"]):
        dep = connection.execute("SELECT status FROM workforce_tasks WHERE task_id = ?", (dep_id,)).fetchone()
        if dep is None or dep["status"] != "done":
            raise _bad(f"dependency {dep_id} is not done")

    brief = brief_task(environ, root, connection, tid, change_id, strict_run_start=True)
    run_id = uuid.uuid4().hex
    started_at = workforce._now()
    has_parity = connection.execute("PRAGMA user_version").fetchone()[0] >= 24
    attempt = connection.execute("SELECT COUNT(*) FROM workforce_runs WHERE task_id = ?", (tid,)).fetchone()[0] + 1
    try:
        connection.execute("BEGIN")
        if has_parity:
            connection.execute(
                "INSERT INTO workforce_runs"
                " (run_id, root, project_id, task_id, employee_id, harness, state, brief_hash, brief_cut, openspec_change, started_at, attempt)"
                " VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?, ?)",
                (run_id, str(root), task["project_id"], tid, task["assignee_id"], clean_harness,
                 brief["hash"], json.dumps(brief["cut"]), change_id, started_at, attempt),
            )
        else:
            connection.execute(
                "INSERT INTO workforce_runs"
                " (run_id, root, project_id, task_id, employee_id, harness, state, brief_hash, brief_cut, openspec_change, started_at)"
                " VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?)",
                (run_id, str(root), task["project_id"], tid, task["assignee_id"], clean_harness,
                 brief["hash"], json.dumps(brief["cut"]), change_id, started_at),
            )
        connection.execute("UPDATE workforce_tasks SET status = 'in_progress' WHERE task_id = ?", (tid,))
        connection.execute("COMMIT")
    except sqlite3.Error as error:
        try:
            connection.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        raise IndexStoreError(INTERNAL_ERROR, "The run could not be started.") from error

    return {
        "run_id": run_id,
        "task_id": tid,
        "project_id": task["project_id"],
        "employee_id": task["assignee_id"],
        "harness": clean_harness,
        "state": "running",
        "started_at": started_at,
        "brief": {k: brief[k] for k in ("text", "hash", "bytes", "sources", "cut", "missing")},
    }


def _run_summary(row: sqlite3.Row) -> dict:
    keys = set(row.keys())
    elapsed_ms = row["elapsed_ms"]
    return {
        "run_id": row["run_id"],
        "project_id": row["project_id"],
        "task_id": row["task_id"],
        "employee_id": row["employee_id"],
        "harness": row["harness"],
        "model": row["model"] if "model" in keys else None,
        "attempt": row["attempt"] if "attempt" in keys else 1,
        "state": row["state"],
        "brief_hash": row["brief_hash"],
        "brief_cut": json.loads(row["brief_cut"]),
        "openspec_change": row["openspec_change"],
        "started_at": row["started_at"],
        "submitted_at": row["submitted_at"],
        "elapsed_ms": elapsed_ms,
        "duration_s": round(elapsed_ms / 1000.0, 3) if elapsed_ms is not None else None,
        "tokens": row["tokens"],
        "tokens_in": row["tokens_in"] if "tokens_in" in keys else None,
        "tokens_out": row["tokens_out"] if "tokens_out" in keys else None,
        "outcome": row["outcome"],
        "evidence": json.loads(row["evidence"]),
        "output_sha256": row["output_sha256"],
        "output_source": row["output_source"],
        "output_trusted": bool(row["output_trusted"]),
    }


def submit_run(environ, connection: sqlite3.Connection, run_id: object, result: object) -> dict:
    if not ready(connection) or not isinstance(run_id, str) or not run_id.strip():
        raise _bad("no run has that id")
    clean = validate_submission(result)
    rid = run_id.strip()
    row = connection.execute("SELECT * FROM workforce_runs WHERE run_id = ?", (rid,)).fetchone()
    if row is None:
        raise _bad("no run has that id")
    if row["state"] != "running":
        raise IndexStoreError(RUN_CLOSED, f"run {rid} is already {row['state']}")

    submitted_at = workforce._now()
    task_status = "done" if clean["outcome"] == "completed" else "blocked"
    has_parity = connection.execute("PRAGMA user_version").fetchone()[0] >= 24
    try:
        connection.execute("BEGIN")
        if has_parity:
            connection.execute(
                "UPDATE workforce_runs SET state = 'submitted', submitted_at = ?, elapsed_ms = ?, tokens = ?,"
                " model = ?, tokens_in = ?, tokens_out = ?,"
                " outcome = ?, evidence = ?, output = ?, output_sha256 = ?, output_source = 'agent', output_trusted = 0"
                " WHERE run_id = ?",
                (submitted_at, clean["elapsed_ms"], clean["tokens"], clean["model"], clean["tokens_in"],
                 clean["tokens_out"], clean["outcome"], json.dumps(clean["evidence"]), clean["output"],
                 clean["output_sha256"], rid),
            )
        else:
            connection.execute(
                "UPDATE workforce_runs SET state = 'submitted', submitted_at = ?, elapsed_ms = ?, tokens = ?,"
                " outcome = ?, evidence = ?, output = ?, output_sha256 = ?, output_source = 'agent', output_trusted = 0"
                " WHERE run_id = ?",
                (submitted_at, clean["elapsed_ms"], clean["tokens"], clean["outcome"],
                 json.dumps(clean["evidence"]), clean["output"], clean["output_sha256"], rid),
            )
        connection.execute("UPDATE workforce_tasks SET status = ? WHERE task_id = ?", (task_status, row["task_id"]))
        connection.execute("COMMIT")
    except sqlite3.Error as error:
        try:
            connection.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        raise IndexStoreError(INTERNAL_ERROR, "The run could not be submitted.") from error

    updated = connection.execute("SELECT * FROM workforce_runs WHERE run_id = ?", (rid,)).fetchone()
    return _run_summary(updated)


def cancel_run(environ, root: str, connection: sqlite3.Connection, run_id: object) -> dict:
    if not ready(connection) or not isinstance(run_id, str) or not run_id.strip():
        raise _bad("no run has that id")
    rid = run_id.strip()
    row = connection.execute("SELECT * FROM workforce_runs WHERE root = ? AND run_id = ?", (str(root), rid)).fetchone()
    if row is None:
        raise _bad("no run has that id")
    if row["state"] != "running":
        raise IndexStoreError(RUN_CLOSED, f"run {rid} is already {row['state']}")

    try:
        connection.execute("BEGIN")
        connection.execute("UPDATE workforce_runs SET state = 'cancelled' WHERE run_id = ?", (rid,))
        connection.execute("UPDATE workforce_tasks SET status = 'pending' WHERE task_id = ?", (row["task_id"],))
        connection.execute("COMMIT")
    except sqlite3.Error as error:
        try:
            connection.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        raise IndexStoreError(INTERNAL_ERROR, "The run could not be cancelled.") from error

    updated = connection.execute("SELECT * FROM workforce_runs WHERE run_id = ?", (rid,)).fetchone()
    return _run_summary(updated)


def list_runs(connection: sqlite3.Connection | None, root: str, task_id: object = None,
              project_id: object = None, limit: object = 100) -> list[dict]:
    if not ready(connection):
        return []
    assert connection is not None
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1 or limit > 500:
        raise _bad("limit must be an integer between 1 and 500")
    params: list[object] = [str(root)]
    where = "root = ?"
    if task_id is not None:
        where += " AND task_id = ?"
        params.append(str(task_id))
    if project_id is not None:
        where += " AND project_id = ?"
        params.append(str(project_id))
    params.append(limit)
    rows = connection.execute(
        f"SELECT * FROM workforce_runs WHERE {where} ORDER BY started_at DESC, rowid DESC LIMIT ?",
        tuple(params),
    ).fetchall()
    return [_run_summary(r) for r in rows]


def get_run(connection: sqlite3.Connection | None, root: str, run_id: object) -> dict:
    if not ready(connection) or not isinstance(run_id, str) or not run_id.strip():
        raise _bad("no run has that id")
    assert connection is not None
    row = connection.execute(
        "SELECT * FROM workforce_runs WHERE root = ? AND run_id = ?",
        (str(root), run_id.strip()),
    ).fetchone()
    if row is None:
        raise _bad("no run has that id")
    return {**_run_summary(row), "output": row["output"]}


def task_work(environ, root: str, connection: sqlite3.Connection | None, task_id: object) -> dict:
    task = workforce_planning.get_task(connection, root, task_id)
    assert connection is not None
    emp = None
    try:
        emp = workforce_employees.get_employee(environ, root, task["assignee_id"])
    except IndexStoreError:
        pass
    total = connection.execute(
        "SELECT COUNT(*) FROM workforce_runs WHERE root = ? AND task_id = ?",
        (str(root), task["task_id"]),
    ).fetchone()[0]
    runs = list_runs(connection, root, task_id=task["task_id"], limit=100)
    latest = next((r["outcome"] for r in runs if r["state"] == "submitted"), None)
    return {
        "task": {k: task[k] for k in ("task_id", "project_id", "step_key", "task_template_id", "role_id", "assignee_id", "status", "depends_on")},
        "project": task["project"],
        "employee": emp,
        "latest_outcome": latest,
        "run_count": total,
        "runs_truncated": total > len(runs),
        "runs": runs,
    }
