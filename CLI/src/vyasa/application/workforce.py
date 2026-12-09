"""Local workforce definitions: scopes, teams, roles, task templates and workflows as OKF files.

Files are the source of truth for definitions; SQLite holds stable identifiers and workflow approvals only. Nothing
here executes a definition, starts an agent, writes a repository, or leaves the machine.
"""
from __future__ import annotations

import hashlib
import os
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from vyasa.application import skills as skill_store
from vyasa.application import workforce_files as files
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import (
    validate_role, validate_scope, validate_task, validate_team, validate_workflow,
)

WORKFORCE_SCHEMA = 21
KINDS = ("team", "role", "task", "workflow")


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def _reason(error: Exception) -> str:
    return str(error).split(": ", 1)[-1]


def _unlink(path: Path, message: str) -> None:
    try:
        path.unlink()
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, message) from error


def ready(connection: sqlite3.Connection | None) -> bool:
    """False for no index or one older than the workforce tables (a read never migrates)."""
    return connection is not None and connection.execute("PRAGMA user_version").fetchone()[0] >= WORKFORCE_SCHEMA


# -- identifiers ------------------------------------------------------------------------------------------------

def _allocate(connection: sqlite3.Connection, root: str, scope_id: str, kind: str, slug: str) -> str:
    if not ready(connection):
        raise IndexStoreError(INVALID_INPUT, "The index is not ready for workforce definitions.")
    row = connection.execute(
        "SELECT COALESCE(MAX(sequence), 0) + 1 FROM workforce_identifiers WHERE root = ? AND scope_id = ? AND kind = ? AND slug = ?",
        (str(root), scope_id, kind, slug)).fetchone()
    sequence = row[0]
    identifier = f"{slug}-{sequence}" if kind == "scope" else f"{scope_id}-{slug}-{sequence}"
    connection.execute(
        "INSERT INTO workforce_identifiers (root, scope_id, kind, slug, sequence, identifier, state, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, 'active', ?)", (str(root), scope_id, kind, slug, sequence, identifier, _now()))
    return identifier


def _ensure_row(connection: sqlite3.Connection, root: str, scope_id: str, kind: str, identifier: str) -> None:
    """Repair a missing identifier row for a definition that exists on disk; never changes an existing row."""
    if not ready(connection):
        return
    connection.execute(
        "INSERT OR IGNORE INTO workforce_identifiers (root, scope_id, kind, slug, sequence, identifier, state, created_at)"
        " VALUES (?, ?, ?, ?, 1, ?, 'active', ?)", (str(root), scope_id, kind, identifier, identifier, _now()))


def _retire(connection: sqlite3.Connection | None, root: str, identifiers: list[str]) -> None:
    if not ready(connection):
        return
    connection.executemany("UPDATE workforce_identifiers SET state = 'retired' WHERE root = ? AND identifier = ?",
                           [(str(root), identifier) for identifier in identifiers])


def _require_slug(clean: dict) -> None:
    if not clean.get("slug"):
        raise _bad("slug is required when creating a definition")


# -- reading one scope ------------------------------------------------------------------------------------------

def _approvals(connection: sqlite3.Connection | None, root: str) -> dict:
    if not ready(connection):
        return {}
    rows = connection.execute("SELECT scope_id, workflow_id, version_hash, approved_at FROM workforce_workflow_approvals WHERE root = ?", (str(root),))
    return {(r["scope_id"], r["workflow_id"]): (r["version_hash"], r["approved_at"]) for r in rows}


def _missing_projects(connection: sqlite3.Connection | None, project_ids: list[str]) -> list[str]:
    if not project_ids:
        return []
    if connection is None:
        return list(project_ids)
    try:
        marks = ",".join("?" for _ in project_ids)
        rows = connection.execute(f"SELECT project_id FROM projects WHERE project_id IN ({marks})", tuple(project_ids)).fetchall()
        have = {row[0] for row in rows}
    except sqlite3.Error:
        return list(project_ids)
    return [project_id for project_id in project_ids if project_id not in have]


def _read_records(environ, root: str, scope_id: str, kind: str, validate, invalid: list[dict]) -> tuple[list[dict], dict[str, bytes]]:
    folder = files.record_dir(environ, root, scope_id, kind)
    found, raw = [], {}
    for path in sorted(folder.glob("*.md")) if folder.is_dir() else []:
        try:
            data = path.read_bytes()
            clean = validate(files.parse(data, kind))
            if clean.get("scope_id") != scope_id:
                raise ValueError("the definition belongs to another scope")
        except (OSError, ValueError, IndexStoreError) as error:
            invalid.append({"id": path.stem, "kind": kind, "reason": _reason(error)})
            continue
        found.append({**clean, "hash": files.file_hash(data)})
        raw[clean["id"]] = data
    return found, raw


def _task_reference_problem(task: dict, teams: dict, roles: dict, skill_hashes: dict) -> str:
    if task["role_id"] not in roles:
        return "names a role that does not exist: " + task["role_id"]
    team = teams.get(task["stage_ref"]["team_id"])
    if team is None:
        return "names a team that does not exist: " + task["stage_ref"]["team_id"]
    if task["stage_ref"]["position"] not in {stage["position"] for stage in team["stages"]}:
        return f"names stage position {task['stage_ref']['position']} that {team['id']} does not have"
    missing = [skill for skill in task["skills"] if skill not in skill_hashes]
    if missing:
        return "uses a skill that does not exist: " + ", ".join(missing)
    return ""


def _workflow_hash(workflow: dict, raw_workflow: bytes, tasks: dict, task_raw: dict[str, bytes],
                   roles: dict, role_raw: dict[str, bytes], skill_hashes: dict[str, str]) -> str:
    """A fixed-order SHA-256 over the workflow file, its task templates, their roles and their skills."""
    digest = hashlib.sha256()
    digest.update(raw_workflow)
    task_ids: list[str] = []
    for step in workflow["steps"]:
        if step["task_id"] not in task_ids:
            task_ids.append(step["task_id"])
    for task_id in task_ids:
        digest.update(b"\0task:" + task_id.encode() + b"\0")
        digest.update(task_raw.get(task_id, b""))
    role_ids: list[str] = []
    for task_id in task_ids:
        task = tasks.get(task_id)
        if task and task["role_id"] not in role_ids:
            role_ids.append(task["role_id"])
    for role_id in role_ids:
        digest.update(b"\0role:" + role_id.encode() + b"\0")
        digest.update(role_raw.get(role_id, b""))
    skill_ids = sorted(
        {skill for task_id in task_ids if tasks.get(task_id) for skill in tasks[task_id]["skills"]}
        | {skill for role_id in role_ids if roles.get(role_id) for skill in roles[role_id]["skills"]}
    )
    for skill_id in skill_ids:
        digest.update(b"\0skill:" + skill_id.encode() + b"\0")
        digest.update(skill_hashes.get(skill_id, "").encode())
    return digest.hexdigest()


def _load_scope(environ, root: str, scope_id: str, connection: sqlite3.Connection | None) -> dict:
    path = files.scope_file(environ, root, scope_id)
    if not path.is_file():
        raise _bad("no scope has that id")
    invalid: list[dict] = []
    try:
        data = path.read_bytes()
        scope = validate_scope(files.parse(data, "scope"))
    except (OSError, ValueError, IndexStoreError) as error:
        raise _bad("the scope file cannot be read: " + _reason(error))
    teams, _ = _read_records(environ, root, scope_id, "team", validate_team, invalid)
    roles, role_raw = _read_records(environ, root, scope_id, "role", validate_role, invalid)
    tasks, task_raw = _read_records(environ, root, scope_id, "task", validate_task, invalid)
    workflows, workflow_raw = _read_records(environ, root, scope_id, "workflow", validate_workflow, invalid)
    skill_hashes = skill_store.hashes(environ, root)
    teams_by_id = {team["id"]: team for team in teams}
    roles_by_id = {role["id"]: role for role in roles}
    tasks_by_id: dict[str, dict] = {}
    for task in tasks:
        problem = _task_reference_problem(task, teams_by_id, roles_by_id, skill_hashes)
        if problem:
            invalid.append({"id": task["id"], "kind": "task", "reason": problem})
            task_raw.pop(task["id"], None)
        else:
            tasks_by_id[task["id"]] = task
    tasks = [task for task in tasks if task["id"] in tasks_by_id]
    approvals = _approvals(connection, root)
    summaries = []
    for workflow in workflows:
        missing = [step["task_id"] for step in workflow["steps"] if step["task_id"] not in tasks_by_id]
        if missing:
            invalid.append({"id": workflow["id"], "kind": "workflow", "reason": "uses task templates that do not exist: " + ", ".join(missing)})
        digest = _workflow_hash(workflow, workflow_raw[workflow["id"]], tasks_by_id, task_raw, roles_by_id, role_raw, skill_hashes)
        approval = approvals.get((scope_id, workflow["id"]))
        approved = approval is not None and approval[0] == digest and not missing
        summaries.append({**workflow, "step_count": len(workflow["steps"]), "hash": digest,
                          "status": "approved" if approved else "draft", "approved_at": approval[1] if approved else None})
    scope = {**scope, "id": scope["id"] or scope_id, "team_ids": [team["id"] for team in teams],
             "missing_projects": _missing_projects(connection, scope["project_ids"])}
    return {"scope": scope, "teams": teams, "roles": roles, "tasks": tasks, "workflows": summaries,
            "invalid": invalid, "task_raw": task_raw, "role_raw": role_raw, "skill_hashes": skill_hashes,
            "workflow_raw": workflow_raw}


def read_scopes(environ, root: str, connection: sqlite3.Connection | None) -> list[dict]:
    found = []
    for scope_id in files.list_scope_ids(environ, root):
        try:
            scope = _load_scope(environ, root, scope_id, connection)["scope"]
        except IndexStoreError as error:
            found.append({"id": scope_id, "status": "invalid", "message": _reason(error)})
            continue
        found.append({"id": scope["id"], "name": scope["name"], "objective": scope["objective"],
                      "technologies": scope["technologies"], "team_ids": scope["team_ids"],
                      "project_ids": scope["project_ids"], "status": "ok"})
    return found


def get_scope(environ, root: str, connection: sqlite3.Connection | None, scope_id: object) -> dict:
    identifier = files.safe_id(scope_id)
    loaded = _load_scope(environ, root, identifier, connection)
    scope = loaded["scope"]
    return {**scope, "status": "ok", "teams": loaded["teams"], "roles": loaded["roles"], "tasks": loaded["tasks"],
            "workflows": [{k: w[k] for k in ("id", "scope_id", "name", "kind", "step_count", "hash", "status", "approved_at")}
                          for w in loaded["workflows"]],
            "invalid": loaded["invalid"]}


# -- writing definitions ----------------------------------------------------------------------------------------

def _write_new(environ, root: str, connection: sqlite3.Connection, scope_id: str, kind: str, clean: dict, path: Path) -> dict:
    data = files.render(kind, clean, root)
    try:
        files.write_file(path, data, f"The {kind} could not be saved.")
    except IndexStoreError:
        _retire(connection, root, [clean["id"]])
        raise
    return {"id": clean["id"], "scope_id": scope_id, "hash": files.file_hash(data)}


def _write_existing(environ, root: str, connection: sqlite3.Connection, scope_id: str, kind: str, clean: dict, path: Path) -> dict:
    data = files.render(kind, clean, root)
    files.write_file(path, data, f"The {kind} could not be saved.")
    _ensure_row(connection, root, scope_id, kind, clean["id"])
    return {"id": clean["id"], "scope_id": scope_id, "hash": files.file_hash(data)}


def _prepare(environ, root: str, connection: sqlite3.Connection, kind: str, clean: dict, validate_scope_id: bool = True) -> tuple[str, Path, bool]:
    scope_id = clean["scope_id"]
    if validate_scope_id and not files.scope_file(environ, root, scope_id).is_file():
        raise _bad("no scope has that id")
    if clean.get("id"):
        path = files.record_file(environ, root, scope_id, kind, clean["id"])
        if not path.is_file():
            raise _bad(f"no {kind} has that id")
        return scope_id, path, False
    _require_slug(clean)
    clean["id"] = _allocate(connection, root, scope_id, kind, clean["slug"])
    return scope_id, files.record_file(environ, root, scope_id, kind, clean["id"]), True


def save_scope(environ, root: str, connection: sqlite3.Connection, scope: object) -> dict:
    clean = validate_scope(scope)
    if clean["id"]:
        path = files.scope_file(environ, root, clean["id"])
        if not path.is_file():
            raise _bad("no scope has that id")
        files.write_file(path, files.render("scope", clean, root), "The scope could not be saved.")
        _ensure_row(connection, root, "", "scope", clean["id"])
        return {"id": clean["id"], "status": "ok"}
    _require_slug(clean)
    clean["id"] = _allocate(connection, root, "", "scope", clean["slug"])
    path = files.scope_file(environ, root, clean["id"])
    try:
        files.write_file(path, files.render("scope", clean, root), "The scope could not be saved.")
    except IndexStoreError:
        _retire(connection, root, [clean["id"]])
        raise
    return {"id": clean["id"], "status": "ok"}


def delete_scope(environ, root: str, connection: sqlite3.Connection, scope_id: object) -> dict:
    identifier = files.safe_id(scope_id)
    if not files.scope_file(environ, root, identifier).is_file():
        raise _bad("no scope has that id")
    identifiers = [identifier]
    for kind in KINDS:
        folder = files.record_dir(environ, root, identifier, kind)
        identifiers += [path.stem for path in sorted(folder.glob("*.md"))] if folder.is_dir() else []
    files.remove_tree(files.scope_dir(environ, root, identifier), "The scope could not be deleted.")
    _retire(connection, root, identifiers)
    if ready(connection):
        connection.execute("DELETE FROM workforce_workflow_approvals WHERE root = ? AND scope_id = ?", (str(root), identifier))
    return {"id": identifier}


def save_team(environ, root: str, connection: sqlite3.Connection, team: object) -> dict:
    clean = validate_team(team)
    scope_id, path, created = _prepare(environ, root, connection, "team", clean)
    result = _write_new(environ, root, connection, scope_id, "team", clean, path) if created else \
        _write_existing(environ, root, connection, scope_id, "team", clean, path)
    return {"id": result["id"], "scope_id": scope_id}


def save_role(environ, root: str, connection: sqlite3.Connection, role: object) -> dict:
    clean = validate_role(role)
    missing = [skill for skill in clean["skills"] if skill not in skill_store.hashes(environ, root)]
    if missing:
        raise _bad("uses a skill that does not exist: " + ", ".join(missing))
    scope_id, path, created = _prepare(environ, root, connection, "role", clean)
    result = _write_new(environ, root, connection, scope_id, "role", clean, path) if created else \
        _write_existing(environ, root, connection, scope_id, "role", clean, path)
    return {"id": result["id"], "scope_id": scope_id, "hash": result["hash"]}


def save_task(environ, root: str, connection: sqlite3.Connection, task: object) -> dict:
    clean = validate_task(task)
    scope_id = clean["scope_id"]
    if not files.scope_file(environ, root, scope_id).is_file():
        raise _bad("no scope has that id")
    try:
        role = validate_role(files.parse(files.record_file(environ, root, scope_id, "role", clean["role_id"]).read_bytes(), "role"))
    except (OSError, ValueError, IndexStoreError):
        raise _bad("names a role that does not exist: " + clean["role_id"])
    if role["scope_id"] != scope_id:
        raise _bad("names a role that belongs to another scope: " + clean["role_id"])
    try:
        team = validate_team(files.parse(files.record_file(environ, root, scope_id, "team", clean["stage_ref"]["team_id"]).read_bytes(), "team"))
    except (OSError, ValueError, IndexStoreError):
        raise _bad("names a team that does not exist: " + clean["stage_ref"]["team_id"])
    if clean["stage_ref"]["position"] not in {stage["position"] for stage in team["stages"]}:
        raise _bad(f"names stage position {clean['stage_ref']['position']} that {team['id']} does not have")
    missing = [skill for skill in clean["skills"] if skill not in skill_store.hashes(environ, root)]
    if missing:
        raise _bad("uses a skill that does not exist: " + ", ".join(missing))
    scope_id, path, created = _prepare(environ, root, connection, "task", clean, validate_scope_id=False)
    result = _write_new(environ, root, connection, scope_id, "task", clean, path) if created else \
        _write_existing(environ, root, connection, scope_id, "task", clean, path)
    return {"id": result["id"], "scope_id": scope_id, "hash": result["hash"]}


def save_workflow(environ, root: str, connection: sqlite3.Connection, workflow: object) -> dict:
    clean = validate_workflow(workflow)
    scope_id = clean["scope_id"]
    if not files.scope_file(environ, root, scope_id).is_file():
        raise _bad("no scope has that id")
    for step in clean["steps"]:
        task_path = files.record_file(environ, root, scope_id, "task", step["task_id"])
        if not task_path.is_file():
            raise _bad("names a task template that does not exist: " + step["task_id"])
        try:
            task = validate_task(files.parse(task_path.read_bytes(), "task"))
        except (OSError, ValueError, IndexStoreError):
            raise _bad("names a task template that cannot be read: " + step["task_id"])
        if task["scope_id"] != scope_id:
            raise _bad("names a task template that belongs to another scope: " + step["task_id"])
    scope_id, path, created = _prepare(environ, root, connection, "workflow", clean, validate_scope_id=False)
    result = _write_new(environ, root, connection, scope_id, "workflow", clean, path) if created else \
        _write_existing(environ, root, connection, scope_id, "workflow", clean, path)
    return {"id": result["id"], "scope_id": scope_id, "hash": result["hash"], "status": "draft"}


# -- deleting definitions ---------------------------------------------------------------------------------------

def _locate(environ, root: str, kind: str, record_id: object) -> tuple[str, Path]:
    identifier = files.safe_id(record_id)
    for scope_id in files.list_scope_ids(environ, root):
        path = files.record_file(environ, root, scope_id, kind, identifier)
        if path.is_file():
            return scope_id, path
    raise _bad(f"no {kind} has that id")


def _scope_tasks(environ, root: str, scope_id: str) -> list[dict]:
    invalid: list[dict] = []
    tasks, _ = _read_records(environ, root, scope_id, "task", validate_task, invalid)
    return tasks


def delete_team(environ, root: str, connection: sqlite3.Connection, team_id: object) -> dict:
    scope_id, path = _locate(environ, root, "team", team_id)
    referenced = [task["id"] for task in _scope_tasks(environ, root, scope_id) if task["stage_ref"]["team_id"] == path.stem]
    if referenced:
        raise _bad("The team is used by task templates: " + ", ".join(referenced) + ". Remove it from them first.")
    _unlink(path, "The team could not be deleted.")
    _retire(connection, root, [path.stem])
    return {"id": path.stem}


def delete_role(environ, root: str, connection: sqlite3.Connection, role_id: object) -> dict:
    scope_id, path = _locate(environ, root, "role", role_id)
    referenced = [task["id"] for task in _scope_tasks(environ, root, scope_id) if task["role_id"] == path.stem]
    if referenced:
        raise _bad("The role is used by task templates: " + ", ".join(referenced) + ". Remove it from them first.")
    _unlink(path, "The role could not be deleted.")
    _retire(connection, root, [path.stem])
    return {"id": path.stem}


def delete_task(environ, root: str, connection: sqlite3.Connection, task_id: object) -> dict:
    scope_id, path = _locate(environ, root, "task", task_id)
    invalid: list[dict] = []
    workflows, _ = _read_records(environ, root, scope_id, "workflow", validate_workflow, invalid)
    referenced = [workflow["id"] for workflow in workflows if any(step["task_id"] == path.stem for step in workflow["steps"])]
    if referenced:
        raise _bad("The task template is used by workflows: " + ", ".join(referenced) + ". Remove it from them first.")
    _unlink(path, "The task template could not be deleted.")
    _retire(connection, root, [path.stem])
    return {"id": path.stem}


def delete_workflow(environ, root: str, connection: sqlite3.Connection, workflow_id: object) -> dict:
    scope_id, path = _locate(environ, root, "workflow", workflow_id)
    _unlink(path, "The workflow could not be deleted.")
    _retire(connection, root, [path.stem])
    if ready(connection):
        connection.execute("DELETE FROM workforce_workflow_approvals WHERE root = ? AND scope_id = ? AND workflow_id = ?",
                          (str(root), scope_id, path.stem))
    return {"id": path.stem}


# -- workflows --------------------------------------------------------------------------------------------------

def _find_workflow(environ, root: str, connection: sqlite3.Connection | None, workflow_id: object) -> dict:
    scope_id, _ = _locate(environ, root, "workflow", workflow_id)
    loaded = _load_scope(environ, root, scope_id, connection)
    for workflow in loaded["workflows"]:
        if workflow["id"] == files.safe_id(workflow_id):
            return {**workflow, "invalid": [item for item in loaded["invalid"] if item["kind"] in ("task", "workflow")]}
    raise _bad("no workflow has that id")


def list_workflows(environ, root: str, connection: sqlite3.Connection | None, scope_id: object = None) -> list[dict]:
    scopes = files.list_scope_ids(environ, root)
    if scope_id is not None:
        wanted = files.safe_id(scope_id)
        if wanted not in scopes:
            raise _bad("no scope has that id")
        scopes = [wanted]
    found = []
    for current in scopes:
        try:
            loaded = _load_scope(environ, root, current, connection)
        except IndexStoreError:
            continue
        found += [{k: w[k] for k in ("id", "scope_id", "name", "kind", "step_count", "hash", "status", "approved_at")}
                  for w in loaded["workflows"]]
    return sorted(found, key=lambda item: item["id"])


def get_workflow(environ, root: str, connection: sqlite3.Connection | None, workflow_id: object) -> dict:
    workflow = _find_workflow(environ, root, connection, workflow_id)
    return {**workflow, "steps": workflow["steps"]}


def approve_workflow(environ, root: str, connection: sqlite3.Connection, workflow_id: object, digest: object) -> dict:
    workflow = _find_workflow(environ, root, connection, workflow_id)
    if digest != workflow["hash"]:
        raise _bad("The workflow changed since it was read; review it again before approving.")
    at = _now()
    connection.execute(
        "INSERT INTO workforce_workflow_approvals (root, scope_id, workflow_id, version_hash, approved_at) VALUES (?, ?, ?, ?, ?)"
        " ON CONFLICT (root, scope_id, workflow_id) DO UPDATE SET version_hash = excluded.version_hash, approved_at = excluded.approved_at",
        (str(root), workflow["scope_id"], workflow["id"], workflow["hash"], at))
    return {"id": workflow["id"], "hash": workflow["hash"], "approved_at": at}


# -- copying a scope --------------------------------------------------------------------------------------------

def copy_scope(environ, from_root: str, to_root: str, connection: sqlite3.Connection, scope_id: object) -> dict:
    identifier = files.safe_id(scope_id)
    if not files.scope_file(environ, from_root, identifier).is_file():
        raise _bad("no scope has that id in the source workspace")
    destination = files.scope_dir(environ, to_root, identifier)
    if destination.exists():
        raise _bad("the destination already has the scope " + identifier)
    tree: dict[str, bytes] = {}
    for path in sorted(files.scope_dir(environ, from_root, identifier).rglob("*.md")):
        relative = path.relative_to(files.scope_dir(environ, from_root, identifier)).as_posix()
        if relative == "scope.md" or any(relative.startswith(folder + "/") for folder in files.KIND_FOLDERS.values()):
            tree[relative] = path.read_bytes()
    identifiers = [identifier] + [Path(relative).stem for relative in tree if relative != "scope.md"]
    if ready(connection):
        marks = ",".join("?" for _ in identifiers)
        existing = connection.execute(f"SELECT identifier FROM workforce_identifiers WHERE root = ? AND identifier IN ({marks})",
                                      (str(to_root), *identifiers)).fetchall()
        if existing:
            raise _bad("the destination already has the definition " + existing[0][0])
    base = files.workforce_dir(environ, to_root)
    temporary = files.write_tree(base, tree, "The scope could not be copied.")
    source_rows = {}
    if ready(connection):
        marks = ",".join("?" for _ in identifiers)
        source_rows = {row["identifier"]: row for row in connection.execute(
            f"SELECT * FROM workforce_identifiers WHERE root = ? AND identifier IN ({marks})", (str(from_root), *identifiers))}
    renamed = False
    try:
        connection.execute("BEGIN")
        if ready(connection):
            for current in identifiers:
                row = source_rows.get(current)
                if row is not None:
                    connection.execute(
                        "INSERT INTO workforce_identifiers (root, scope_id, kind, slug, sequence, identifier, state, created_at)"
                        " VALUES (?, ?, ?, ?, ?, ?, 'active', ?)",
                        (str(to_root), row["scope_id"], row["kind"], row["slug"], row["sequence"], row["identifier"], _now()))
                else:
                    connection.execute(
                        "INSERT INTO workforce_identifiers (root, scope_id, kind, slug, sequence, identifier, state, created_at)"
                        " VALUES (?, ?, ?, ?, 1, ?, 'active', ?)",
                        (str(to_root), "" if current == identifier else identifier, "scope" if current == identifier else "team",
                         current, current, _now()))
        os.replace(temporary, destination)
        renamed = True
        connection.execute("COMMIT")
    except (OSError, sqlite3.Error) as error:
        try:
            connection.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        if renamed:
            shutil.rmtree(destination, ignore_errors=True)
        shutil.rmtree(temporary, ignore_errors=True)
        raise IndexStoreError(INVALID_INPUT, "The scope could not be copied to the destination workspace.") from error
    counts = {kind: sum(1 for relative in tree if relative.startswith(folder + "/")) for kind, folder in files.KIND_FOLDERS.items()}
    return {"scope_id": identifier, "copied": {"teams": counts["team"], "roles": counts["role"], "tasks": counts["task"], "workflows": counts["workflow"]}}
