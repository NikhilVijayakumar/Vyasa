"""Workspace skills: reusable instructions with attached files (configuration, YAML, JSON, scripts) that tasks of a rule can use. Pure functions, no I/O."""
from __future__ import annotations

import re

from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.rules import ID_PATTERN, MAX_ID, _text

MAX_TITLE, MAX_DESCRIPTION, MAX_INSTRUCTIONS = 120, 300, 8000
MAX_RESOURCES, MAX_RESOURCE_BYTES, MAX_SKILL_BYTES = 8, 16 * 1024, 64 * 1024
RESOURCE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def validate_skill(skill: object) -> dict:
    """A clean copy of a skill (id, title, description, instructions and files), or INVALID_INPUT naming the field."""
    if not isinstance(skill, dict):
        raise _bad("the skill must be an object")
    skill_id = skill.get("id")
    if not isinstance(skill_id, str) or len(skill_id) > MAX_ID or not ID_PATTERN.match(skill_id):
        raise _bad(f"id must be lowercase letters, digits and hyphens, at most {MAX_ID} characters")
    resources = skill.get("resources", [])
    if not isinstance(resources, list) or len(resources) > MAX_RESOURCES:
        raise _bad(f"resources must be a list of at most {MAX_RESOURCES} files")
    clean, total = [], 0
    for index, item in enumerate(resources, 1):
        if not isinstance(item, dict):
            raise _bad(f"file {index} must be an object")
        name = item.get("name")
        if not isinstance(name, str) or not RESOURCE_NAME.match(name):
            raise _bad(f"file {index} name uses letters, digits, dots, hyphens and underscores, and has no folder")
        if any(r["name"] == name for r in clean):
            raise _bad(f"file {index} repeats the name {name}")
        content = item.get("content")
        if not isinstance(content, str):
            raise _bad(f"file {name} content must be text")
        if len(content.encode("utf-8")) > MAX_RESOURCE_BYTES:
            raise _bad(f"file {name} has at most {MAX_RESOURCE_BYTES // 1024} KiB")
        total += len(content.encode("utf-8"))
        clean.append({"name": name, "content": content})
    if total > MAX_SKILL_BYTES:
        raise _bad(f"a skill's files have at most {MAX_SKILL_BYTES // 1024} KiB in all")
    return {"id": skill_id, "title": _text(skill.get("title"), "title", MAX_TITLE),
            "description": _text(skill.get("description"), "description", MAX_DESCRIPTION, required=False),
            "instructions": _text(skill.get("instructions"), "instructions", MAX_INSTRUCTIONS), "resources": clean}
