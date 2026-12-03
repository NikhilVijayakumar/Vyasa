"""Workspace skills as files in the data folder (`<data>/skills/<workspace-key>/<id>.md`). Nothing here runs a script: a skill is text for an agent to read."""
from __future__ import annotations

import hashlib
import json
import os
import tempfile
from pathlib import Path

from vyasa.application.configuration.workspace import data_directory
from vyasa.application.rules_files import workspace_key
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, IndexStoreError
from vyasa.domain.skills import validate_skill


def skills_dir(environ, root: str) -> Path:
    return data_directory(environ) / "skills" / workspace_key(root)


def render(skill: dict, root: str) -> bytes:
    """The OKF markdown of a skill: front matter lines are `key: <JSON value>` (valid YAML); the body is for people."""
    head = [("type", "Skill"), ("id", skill["id"]), ("title", skill["title"]), ("description", skill["description"]), ("workspace", str(root)),
            ("instructions", skill["instructions"]), ("resources", skill["resources"])]
    lines = ["---"] + [f"{k}: {json.dumps(v, ensure_ascii=False)}" for k, v in head] + ["---", "", f"# {skill['title']}", ""]
    lines += [skill["description"], ""] if skill["description"] else []
    lines += ["## Instructions", "", skill["instructions"], "", "## Files", ""] + [f"- {r['name']} ({len(r['content'].encode('utf-8'))} bytes)" for r in skill["resources"]]
    return ("\n".join(lines) + "\n").encode("utf-8")


def parse(data: bytes) -> dict:
    text = data.decode("utf-8-sig")
    parts = text.split("\n---", 2) if text.startswith("---") else []
    if len(parts) < 2:
        raise ValueError("the skill has no front matter")
    fields = {}
    for line in parts[0].splitlines()[1:]:
        if line.strip():
            key, _, value = line.partition(":")
            fields[key.strip()] = json.loads(value.strip())
    if fields.get("type") != "Skill":
        raise ValueError("the file is not a skill")
    return validate_skill(fields)


def file_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_skills(environ, root: str) -> list[dict]:
    """Every skill of the workspace with its hash, ordered by id; a file that cannot be read is listed as invalid."""
    folder = skills_dir(environ, root)
    found = []
    for file in sorted(folder.glob("*.md")) if folder.is_dir() else []:
        try:
            data = file.read_bytes()
            found.append({**parse(data), "hash": file_hash(data), "status": "ok"})
        except (OSError, ValueError, IndexStoreError) as error:
            found.append({"id": file.stem, "status": "invalid", "message": str(error).split(": ", 1)[-1]})
    return found


def hashes(environ, root: str) -> dict[str, str]:
    return {s["id"]: s["hash"] for s in read_skills(environ, root) if s["status"] == "ok"}


def get_skill(environ, root: str, skill_id: object) -> dict:
    for skill in read_skills(environ, root):
        if skill["id"] == skill_id and skill["status"] == "ok":
            return skill
    raise IndexStoreError(INVALID_INPUT, "no skill has that id")


def save_skill(environ, root: str, skill: object) -> dict:
    clean = validate_skill(skill)
    folder = skills_dir(environ, root)
    data = render(clean, root)
    temporary = None
    try:
        folder.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(mode="wb", dir=folder, suffix=".tmp", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, folder / f"{clean['id']}.md")
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, "The skill could not be saved.") from error
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    return {"id": clean["id"], "hash": file_hash(data)}


def delete_skill(environ, root: str, skill_id: object, used_by: list[str]) -> dict:
    if not isinstance(skill_id, str) or not skill_id or len(skill_id) > 64 or not all(c.isalnum() or c == "-" for c in skill_id):
        raise IndexStoreError(INVALID_INPUT, "no skill has that id")
    target = skills_dir(environ, root) / f"{skill_id}.md"
    if not target.is_file():
        raise IndexStoreError(INVALID_INPUT, "no skill has that id")
    if used_by:
        raise IndexStoreError(INVALID_INPUT, "The skill is used by: " + ", ".join(used_by) + ". Remove it from those rules first.")
    try:
        target.unlink()
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, "The skill could not be deleted.") from error
    return {"id": skill_id}
