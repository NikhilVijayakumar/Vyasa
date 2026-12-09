"""Local AI employee validation: closed allow-list, no credentials, reporting cycles, relative knowledge paths.

Pure functions, no I/O. Validation returns a clean copy or raises ``INVALID_INPUT`` naming the field.
"""
from __future__ import annotations

import re
from pathlib import PurePosixPath, PureWindowsPath

from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import MAX_GOAL, MAX_NAME, _bad, _identifier, _identifiers, _slug, _text

MAX_BACKSTORY = 2000
MAX_EMPLOYEE_SKILLS = 8
MAX_KNOWLEDGE_PATHS = 8
MAX_KNOWLEDGE_PATH = 300
MAX_RETIRED_AT = 40
STATUSES = ("active", "retired")
ALLOWED_FIELDS = frozenset({
    "id", "scope_id", "slug", "team_id", "role_id", "name", "goal", "backstory",
    "skills", "knowledge_paths", "reports_to", "status", "retired_at",
})
DRIVE_PREFIX = re.compile(r"^[A-Za-z]:")


def validate_knowledge_path(value: object) -> str:
    """Validate one relative knowledge reference; rejects absolute paths and NUL bytes."""
    if not isinstance(value, str):
        raise _bad("knowledge_paths entry must be text")
    raw = value.strip()
    if not raw:
        raise _bad("knowledge_paths entry is required")
    if len(raw) > MAX_KNOWLEDGE_PATH:
        raise _bad(f"knowledge_paths entry has at most {MAX_KNOWLEDGE_PATH} characters")
    if "\x00" in raw:
        raise _bad(f"knowledge_paths entry is invalid: {raw}")
    if raw.startswith(("/", "\\")) or DRIVE_PREFIX.match(raw) or PurePosixPath(raw).is_absolute() or PureWindowsPath(raw).is_absolute():
        raise _bad(f"knowledge_paths entry must be relative, not absolute: {raw}")
    return raw


def _knowledge_paths(value: object) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list) or len(value) > MAX_KNOWLEDGE_PATHS:
        raise _bad(f"knowledge_paths must be a list of at most {MAX_KNOWLEDGE_PATHS} paths")
    clean: list[str] = []
    for item in value:
        path = validate_knowledge_path(item)
        if path not in clean:
            clean.append(path)
    return clean


def validate_employee(employee: object, *, from_file: bool = False) -> dict:
    """Validate an employee record against the closed allow-list; refuses credentials and unknown fields."""
    if not isinstance(employee, dict):
        raise _bad("the employee must be an object")
    unknown = sorted(set(employee) - ALLOWED_FIELDS)
    if unknown:
        raise _bad("unknown or disallowed employee field: " + ", ".join(unknown))

    reports_to_raw = employee.get("reports_to")
    reports_to = None if reports_to_raw in (None, "") else _identifier(reports_to_raw, "reports_to")

    status = employee.get("status", "active")
    if status not in STATUSES:
        raise _bad("status must be active or retired")

    retired_raw = employee.get("retired_at")
    retired_at = None if retired_raw in (None, "") else _text(retired_raw, "retired_at", MAX_RETIRED_AT)
    if from_file and status == "retired" and not retired_at:
        raise _bad("retired_at is required when status is retired")

    return {
        "id": _identifier(employee.get("id"), "id", required=from_file),
        "scope_id": _identifier(employee.get("scope_id"), "scope_id"),
        "slug": _slug(employee["slug"]) if employee.get("slug") is not None else "",
        "team_id": _identifier(employee.get("team_id"), "team_id"),
        "role_id": _identifier(employee.get("role_id"), "role_id"),
        "name": _text(employee.get("name"), "name", MAX_NAME),
        "goal": _text(employee.get("goal"), "goal", MAX_GOAL),
        "backstory": _text(employee.get("backstory"), "backstory", MAX_BACKSTORY),
        "skills": _identifiers(employee.get("skills", []), "skills", MAX_EMPLOYEE_SKILLS),
        "knowledge_paths": _knowledge_paths(employee.get("knowledge_paths", [])),
        "reports_to": reports_to,
        "status": status,
        "retired_at": retired_at,
    }


def check_reporting_cycle(employee_id: str, reports_to: str | None, managers: dict[str, str | None]) -> None:
    """Refuse self-reporting and any reporting cycle in the scope."""
    if not reports_to:
        return
    if reports_to == employee_id:
        raise IndexStoreError(INVALID_INPUT, f"employee {employee_id} cannot report to itself")
    visited: set[str] = {employee_id}
    current: str | None = reports_to
    while current:
        if current in visited:
            raise IndexStoreError(INVALID_INPUT, f"reporting line creates a cycle involving {current}")
        visited.add(current)
        current = managers.get(current)
