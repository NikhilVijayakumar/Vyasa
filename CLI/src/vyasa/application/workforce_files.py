"""Where workforce definitions live and how their OKF markdown is written and read.

Root: ``<data>/workforce/<workspace-key>/``. Front matter is one ``key: <JSON value>`` line per field, as for rules
and skills; the body is for people. Writes are atomic and only ever touch the workforce folder.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path

from vyasa.application.configuration.workspace import data_directory
from vyasa.application.rules_files import workspace_key
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, IndexStoreError

KIND_FOLDERS = {"team": "teams", "role": "roles", "task": "tasks", "workflow": "workflows", "employee": "employees"}
TYPE_NAMES = {"scope": "Scope", "team": "Team", "role": "Role", "task": "TaskTemplate", "workflow": "Workflow", "employee": "Employee"}
FIELDS = {
    "scope": ("id", "name", "objective", "technologies", "project_ids"),
    "team": ("id", "scope_id", "name", "stages"),
    "role": ("id", "scope_id", "name", "level", "goal", "responsibility", "reports_to_level", "skills"),
    "task": ("id", "scope_id", "role_id", "objective", "input", "output_schema", "acceptance_criteria", "stage_ref", "kind", "skills", "retry_max", "reviewer_role_id", "validation_rules"),
    "workflow": ("id", "scope_id", "name", "kind", "steps"),
    "employee": ("id", "scope_id", "slug", "team_id", "role_id", "name", "goal", "backstory", "skills", "knowledge_paths", "reports_to", "status", "retired_at"),
}


def workforce_dir(environ, root: str) -> Path:
    return data_directory(environ) / "workforce" / workspace_key(root)


def scope_dir(environ, root: str, scope_id: str) -> Path:
    return workforce_dir(environ, root) / scope_id


def scope_file(environ, root: str, scope_id: str) -> Path:
    return scope_dir(environ, root, scope_id) / "scope.md"


def record_dir(environ, root: str, scope_id: str, kind: str) -> Path:
    return scope_dir(environ, root, scope_id) / KIND_FOLDERS[kind]


def record_file(environ, root: str, scope_id: str, kind: str, record_id: str) -> Path:
    return record_dir(environ, root, scope_id, kind) / f"{record_id}.md"


def _body(kind: str, record: dict) -> list[str]:
    if kind == "scope":
        return [f"# {record['name']}", "", record["objective"], "", "Technologies: " + (", ".join(record["technologies"]) or "none"),
                "", "Projects: " + (", ".join(record["project_ids"]) or "none")]
    if kind == "team":
        return [f"# {record['name']}", "", "## Stages", ""] + [f"{s['position']}. **{s['name']}** produces {s['output']}" for s in record["stages"]]
    if kind == "role":
        return [f"# {record['name']}", "", f"Level: {record['level']}. Reports to: {record['reports_to_level']}.", "",
                f"Goal: {record['goal']}", "", record["responsibility"], "", "Skills: " + (", ".join(record["skills"]) or "none")]
    if kind == "task":
        return [f"# {record['objective']}", "", f"Role: {record['role_id']}. Kind: {record['kind']}.", "",
                f"Stage: {record['stage_ref']['team_id']} at position {record['stage_ref']['position']}.", "", "Input: " + record["input"], "",
                "Output: " + record["output_schema"], "", "Acceptance criteria:"] + [f"- {c}" for c in record["acceptance_criteria"]] + \
               ["", "Skills: " + (", ".join(record["skills"]) or "none")]
    if kind == "employee":
        return [f"# {record['name']}", "", f"Role: {record['role_id']}. Team: {record['team_id']}. Status: {record['status']}.",
                "", f"Goal: {record['goal']}", "", record["backstory"], "",
                "Skills: " + (", ".join(record["skills"]) or "none"),
                "", "Knowledge: " + (", ".join(record["knowledge_paths"]) or "none")]
    steps = [f"{i}. **{s['key']}** uses {s['task_id']}" + (f" after {', '.join(s['depends_on'])}" if s["depends_on"] else "")
             for i, s in enumerate(record["steps"], 1)]
    return [f"# {record['name']}", "", f"Kind: {record['kind']}", "", "## Steps", ""] + steps


def render(kind: str, record: dict, root: str) -> bytes:
    """The OKF markdown of one definition, with front matter of JSON values."""
    head = [("type", TYPE_NAMES[kind]), ("workspace", str(root))]
    head += [(name, record[name]) for name in FIELDS[kind]]
    lines = ["---"] + [f"{key}: {json.dumps(value, ensure_ascii=False)}" for key, value in head] + ["---", ""]
    lines += _body(kind, record)
    return ("\n".join(lines) + "\n").encode("utf-8")


def parse(data: bytes, kind: str) -> dict:
    """The front-matter fields of one definition; the type must match. Validation is the domain's job."""
    text = data.decode("utf-8-sig")
    parts = text.split("\n---", 2) if text.startswith("---") else []
    if len(parts) < 2:
        raise ValueError("the file has no front matter")
    fields = {}
    for line in parts[0].splitlines()[1:]:
        if line.strip():
            key, _, value = line.partition(":")
            fields[key.strip()] = json.loads(value.strip())
    if fields.get("type") != TYPE_NAMES[kind]:
        raise ValueError(f"the file is not a {TYPE_NAMES[kind].lower()}")
    return fields


def file_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def write_file(path: Path, data: bytes, message: str) -> None:
    """Write one file atomically: a temporary sibling then ``os.replace``."""
    temporary = None
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(mode="wb", dir=path.parent, suffix=".tmp", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, message) from error
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def write_tree(base: Path, files: dict[str, bytes], message: str) -> Path:
    """Write a whole scope tree to a fresh temporary sibling folder and return it; the caller renames it into place."""
    temporary = None
    try:
        base.mkdir(parents=True, exist_ok=True)
        temporary = Path(tempfile.mkdtemp(prefix=".copy-", dir=base))
        for relative, data in files.items():
            target = temporary / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        return temporary
    except OSError as error:
        if temporary is not None:
            shutil.rmtree(temporary, ignore_errors=True)
        raise IndexStoreError(INTERNAL_ERROR, message) from error


def remove_tree(path: Path, message: str) -> None:
    try:
        shutil.rmtree(path)
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, message) from error


def list_scope_ids(environ, root: str) -> list[str]:
    folder = workforce_dir(environ, root)
    return sorted(p.name for p in folder.iterdir() if p.is_dir() and not p.name.startswith(".")) if folder.is_dir() else []


def safe_id(value: object) -> str:
    """A scope or record id used in a path; anything that could escape the folder is refused."""
    from vyasa.domain.workforce import _identifier  # local import keeps the file module free of validation rules
    try:
        return _identifier(value, "id")
    except IndexStoreError as error:
        raise IndexStoreError(INVALID_INPUT, "no record has that id") from error
