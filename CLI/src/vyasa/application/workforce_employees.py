"""Local AI employees: OKF markdown inside a scope, reporting lines, knowledge paths, and retirement.

Files are the source of truth; SQLite holds stable identifiers only. Nothing here authenticates,
executes knowledge or skills, starts an agent, or writes outside `<data>/workforce/`.
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from vyasa.application import skills as skill_store
from vyasa.application import workforce
from vyasa.application import workforce_files as files
from vyasa.application.configuration.workspace import data_directory
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce_employee import check_reporting_cycle, validate_employee


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def _reason(error: Exception) -> str:
    return str(error).split(": ", 1)[-1]


def _parse_employee_file(data: bytes) -> dict:
    fields = files.parse(data, "employee")
    fields.pop("type", None)
    fields.pop("workspace", None)
    return validate_employee(fields, from_file=True)


def _allowed_roots(environ, root: str) -> tuple[Path, Path]:
    return Path(root).resolve(), data_directory(environ).resolve()


def _resolve_knowledge(rel: str, ws_root: Path, data_root: Path) -> Path | None:
    """Resolve ``rel`` inside ``ws_root`` or ``data_root``; returns None if it escapes both."""
    for base in (ws_root, data_root):
        try:
            candidate = (base / rel).resolve()
        except OSError:
            continue
        if candidate.is_relative_to(base):
            return candidate
    return None


def _ensure_knowledge_contained(paths: list[str], environ, root: str) -> None:
    import os
    ws_root, data_root = _allowed_roots(environ, root)
    for rel in paths:
        # Lexical check: reject any path that climbs out of a root via '..'
        if any(part == ".." for part in Path(rel).parts):
            for base in (ws_root, data_root):
                norm = Path(os.path.normpath(base / rel))
                if not norm.is_relative_to(base):
                    raise _bad(f"knowledge_paths entry escapes the workspace or data folder: {rel}")
        # Symlink check: if the entry (or any parent) exists under either root, its resolved target must stay inside
        for base in (ws_root, data_root):
            raw_target = base / rel
            if os.path.lexists(raw_target):
                resolved = raw_target.resolve()
                if not resolved.is_relative_to(ws_root) and not resolved.is_relative_to(data_root):
                    raise _bad(f"knowledge_paths entry escapes the workspace or data folder: {rel}")
            else:
                resolved_parent = raw_target.parent.resolve()
                if not resolved_parent.is_relative_to(ws_root) and not resolved_parent.is_relative_to(data_root):
                    raise _bad(f"knowledge_paths entry escapes the workspace or data folder: {rel}")


def _missing_knowledge(paths: list[str], environ, root: str) -> list[str]:
    ws_root, data_root = _allowed_roots(environ, root)
    missing: list[str] = []
    for rel in paths:
        found = False
        for base in (ws_root, data_root):
            try:
                candidate = (base / rel).resolve()
            except OSError:
                continue
            if candidate.is_relative_to(base) and candidate.exists():
                found = True
                break
        if not found:
            missing.append(rel)
    return missing


def _find_in_other_scope(environ, root: str, scope_id: str, kind: str, record_id: str) -> str | None:
    for other in files.list_scope_ids(environ, root):
        if other != scope_id and files.record_file(environ, root, other, kind, record_id).is_file():
            return other
    return None


def _require_in_scope(environ, root: str, scope_id: str, kind: str, record_id: str) -> None:
    if files.record_file(environ, root, scope_id, kind, record_id).is_file():
        return
    owner = _find_in_other_scope(environ, root, scope_id, kind, record_id)
    if owner is not None:
        raise _bad(f"names a {kind} that belongs to scope {owner}: {record_id}")
    raise _bad(f"names a {kind} that does not exist in scope {scope_id}: {record_id}")


def _read_scope_employees(environ, root: str, scope_id: str) -> tuple[dict[str, dict], list[dict]]:
    folder = files.record_dir(environ, root, scope_id, "employee")
    valid: dict[str, dict] = {}
    invalid: list[dict] = []
    for path in sorted(folder.glob("*.md")) if folder.is_dir() else []:
        try:
            record = _parse_employee_file(path.read_bytes())
            if record["scope_id"] != scope_id:
                raise ValueError("the employee belongs to another scope")
        except (OSError, ValueError, IndexStoreError) as error:
            invalid.append({"id": path.stem, "kind": "employee", "reason": _reason(error)})
            continue
        valid[record["id"]] = record
    return valid, invalid


def _locate_employee(environ, root: str, employee_id: object) -> tuple[str, Path]:
    identifier = files.safe_id(employee_id)
    for scope_id in files.list_scope_ids(environ, root):
        path = files.record_file(environ, root, scope_id, "employee", identifier)
        if path.is_file():
            return scope_id, path
    raise _bad("no employee has that id")


def save_employee(environ, root: str, connection: sqlite3.Connection, employee: object) -> dict:
    clean = validate_employee(employee)
    scope_id = clean["scope_id"]
    if not files.scope_file(environ, root, scope_id).is_file():
        raise _bad("no scope has that id")

    _require_in_scope(environ, root, scope_id, "team", clean["team_id"])
    _require_in_scope(environ, root, scope_id, "role", clean["role_id"])

    missing_skills = [skill for skill in clean["skills"] if skill not in skill_store.hashes(environ, root)]
    if missing_skills:
        raise _bad("uses a skill that does not exist: " + ", ".join(missing_skills))

    _ensure_knowledge_contained(clean["knowledge_paths"], environ, root)

    employees, _ = _read_scope_employees(environ, root, scope_id)
    if clean["id"]:
        existing = employees.get(clean["id"])
        if existing is None:
            path = files.record_file(environ, root, scope_id, "employee", clean["id"])
            if not path.is_file():
                raise _bad("no employee has that id")
            existing = _parse_employee_file(path.read_bytes())
        if clean["team_id"] != existing["team_id"]:
            raise _bad("team_id is immutable after creation")
        if clean["role_id"] != existing["role_id"]:
            raise _bad("role_id is immutable after creation")
        if clean["slug"] and clean["slug"] != existing["slug"]:
            raise _bad("slug is immutable after creation")
        clean["slug"] = existing["slug"]
        clean["status"] = existing["status"]
        clean["retired_at"] = existing["retired_at"]
        created = False
    else:
        if not clean["slug"]:
            raise _bad("slug is required when creating an employee")
        clean["status"] = "active"
        clean["retired_at"] = None
        created = True

    manager_id = clean["reports_to"]
    if manager_id:
        if clean["id"] and manager_id == clean["id"]:
            raise _bad(f"employee {clean['id']} cannot report to itself")
        manager = employees.get(manager_id)
        if manager is None:
            owner = _find_in_other_scope(environ, root, scope_id, "employee", manager_id)
            if owner is not None:
                raise _bad(f"reports_to names an employee in scope {owner}: {manager_id}")
            raise _bad(f"reports_to names an employee that does not exist: {manager_id}")
        if manager["status"] != "active":
            raise _bad(f"reports_to names a retired employee: {manager_id}")
        managers = {eid: rec["reports_to"] for eid, rec in employees.items()}
        check_reporting_cycle(clean["id"] or "__new__", manager_id, managers)

    if created:
        clean["id"] = workforce._allocate(connection, root, scope_id, "employee", clean["slug"])
        path = files.record_file(environ, root, scope_id, "employee", clean["id"])
        data = files.render("employee", clean, root)
        try:
            files.write_file(path, data, "The employee could not be saved.")
        except IndexStoreError:
            workforce._retire(connection, root, [clean["id"]])
            raise
    else:
        path = files.record_file(environ, root, scope_id, "employee", clean["id"])
        files.write_file(path, files.render("employee", clean, root), "The employee could not be saved.")
        workforce._ensure_row(connection, root, scope_id, "employee", clean["id"])

    return {"id": clean["id"], "scope_id": scope_id, "status": clean["status"]}


def get_employee(environ, root: str, employee_id: object) -> dict:
    scope_id, path = _locate_employee(environ, root, employee_id)
    try:
        record = _parse_employee_file(path.read_bytes())
    except (OSError, ValueError, IndexStoreError) as error:
        raise _bad("the employee file cannot be read: " + _reason(error))
    if record["scope_id"] != scope_id:
        raise _bad("the employee belongs to another scope")
    return {**record, "missing_knowledge": _missing_knowledge(record["knowledge_paths"], environ, root)}


def list_employees(environ, root: str, scope_id: object, status: object = None) -> dict:
    identifier = files.safe_id(scope_id)
    if not files.scope_file(environ, root, identifier).is_file():
        raise _bad("no scope has that id")
    if status is not None and status not in ("active", "retired"):
        raise _bad("status must be active or retired")
    employees, invalid = _read_scope_employees(environ, root, identifier)
    managers = {eid: rec["reports_to"] for eid, rec in employees.items()}
    summaries = []
    for eid, rec in employees.items():
        try:
            check_reporting_cycle(eid, rec["reports_to"], managers)
        except IndexStoreError as error:
            invalid.append({"id": eid, "kind": "employee", "reason": _reason(error)})
            continue
        if status is not None and rec["status"] != status:
            continue
        summaries.append({k: rec[k] for k in ("id", "scope_id", "team_id", "role_id", "name", "reports_to", "status")})
    return {"employees": summaries, "invalid": invalid}


def retire_employee(environ, root: str, connection: sqlite3.Connection, employee_id: object) -> dict:
    scope_id, path = _locate_employee(environ, root, employee_id)
    try:
        record = _parse_employee_file(path.read_bytes())
    except (OSError, ValueError, IndexStoreError) as error:
        raise _bad("the employee file cannot be read: " + _reason(error))
    if record["status"] == "retired":
        raise _bad("the employee is already retired")
    record["status"] = "retired"
    record["retired_at"] = workforce._now()
    files.write_file(path, files.render("employee", record, root), "The employee could not be retired.")
    workforce._retire(connection, root, [record["id"]])
    return {"id": record["id"], "status": "retired", "retired_at": record["retired_at"]}
