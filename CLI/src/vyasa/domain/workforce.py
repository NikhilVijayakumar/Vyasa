"""Local workforce definitions: the shape of a scope, team, role, task template and workflow.

Pure functions, no I/O. Validation returns a clean copy or raises ``INVALID_INPUT`` naming the field.
Definitions are text parsed as data; nothing here executes anything.
"""
from __future__ import annotations

import re

from vyasa.domain.index import INVALID_INPUT, IndexStoreError

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
IDENTIFIER_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_SLUG, MAX_IDENTIFIER = 48, 160
MAX_NAME, MAX_OBJECTIVE, MAX_TECHNOLOGY, MAX_TECHNOLOGIES = 120, 2000, 80, 20
MAX_PROJECT_LINKS = 200
MAX_STAGES, MAX_STAGE_NAME, MAX_STAGE_OUTPUT = 50, 80, 300
MAX_LEVEL, MAX_GOAL, MAX_RESPONSIBILITY = 80, 500, 1000
MAX_TASK_INPUT, MAX_OUTPUT_SCHEMA, MAX_KIND = 2000, 2000, 40
MAX_ACCEPTANCE, MAX_ACCEPTANCE_ITEM, MAX_SKILLS = 20, 500, 20
MAX_STEPS, MAX_STEP_KEY, MAX_DEPENDENCIES = 100, 48, 20
MAX_WORKFLOW_NAME = 120
TASK_KINDS = ("work", "review", "quality-check", "audit", "fix", "documentation", "deployment", "evaluate")


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def _text(value: object, name: str, limit: int, *, required: bool = True) -> str:
    if value is None and not required:
        return ""
    if not isinstance(value, str):
        raise _bad(f"{name} must be text")
    value = value.strip()
    if required and not value:
        raise _bad(f"{name} is required")
    if len(value) > limit:
        raise _bad(f"{name} has at most {limit} characters")
    return value


def _slug(value: object, name: str = "slug") -> str:
    if not isinstance(value, str) or not value or len(value) > MAX_SLUG or not SLUG_PATTERN.match(value):
        raise _bad(f"{name} must be lowercase letters, digits and hyphens, at most {MAX_SLUG} characters")
    return value


def _identifier(value: object, name: str, *, required: bool = True) -> str:
    if value is None and not required:
        return ""
    if not isinstance(value, str) or not value or len(value) > MAX_IDENTIFIER or not IDENTIFIER_PATTERN.match(value):
        raise _bad(f"{name} must be a lowercase identifier of letters, digits and hyphens")
    return value


def _identifiers(value: object, name: str, limit: int) -> list[str]:
    if not isinstance(value, list) or len(value) > limit:
        raise _bad(f"{name} must be a list of at most {limit} ids")
    clean: list[str] = []
    for item in value:
        found = _identifier(item, f"{name} entry")
        if found not in clean:
            clean.append(found)
    return clean


def _texts(value: object, name: str, limit: int, item_limit: int, *, required: bool = True) -> list[str]:
    if not isinstance(value, list) or len(value) > limit:
        raise _bad(f"{name} must be a list of at most {limit} entries")
    if required and not value:
        raise _bad(f"{name} is required")
    return [_text(item, f"{name} entry", item_limit) for item in value]


def validate_scope(scope: object) -> dict:
    """A clean scope (id optional, slug, name, objective, technologies, project links), or INVALID_INPUT naming the field."""
    if not isinstance(scope, dict):
        raise _bad("the scope must be an object")
    return {
        "id": _identifier(scope.get("id"), "id", required=False),
        "slug": _slug(scope["slug"]) if scope.get("slug") is not None else "",
        "name": _text(scope.get("name"), "name", MAX_NAME),
        "objective": _text(scope.get("objective"), "objective", MAX_OBJECTIVE),
        "technologies": _texts(scope.get("technologies", []), "technologies", MAX_TECHNOLOGIES, MAX_TECHNOLOGY, required=False),
        "project_ids": _identifiers(scope.get("project_ids", []), "project_ids", MAX_PROJECT_LINKS),
    }


def validate_team(team: object) -> dict:
    """A clean team with ordered stages, or INVALID_INPUT naming the field."""
    if not isinstance(team, dict):
        raise _bad("the team must be an object")
    stages = team.get("stages")
    if not isinstance(stages, list) or not stages:
        raise _bad("stages is required")
    if len(stages) > MAX_STAGES:
        raise _bad(f"stages must be a list of at most {MAX_STAGES} stages")
    clean: list[dict] = []
    positions: set[int] = set()
    for index, stage in enumerate(stages, 1):
        if not isinstance(stage, dict):
            raise _bad(f"stage {index} must be an object")
        position = stage.get("position")
        if isinstance(position, bool) or not isinstance(position, int) or position < 1:
            raise _bad(f"stage {index} position must be a positive whole number")
        if position in positions:
            raise _bad(f"stage {index} repeats position {position}")
        positions.add(position)
        clean.append({"name": _text(stage.get("name"), f"stage {index} name", MAX_STAGE_NAME), "position": position,
                      "output": _text(stage.get("output"), f"stage {index} output", MAX_STAGE_OUTPUT)})
    clean.sort(key=lambda stage: stage["position"])
    return {
        "id": _identifier(team.get("id"), "id", required=False),
        "scope_id": _identifier(team.get("scope_id"), "scope_id"),
        "slug": _slug(team["slug"]) if team.get("slug") is not None else "",
        "name": _text(team.get("name"), "name", MAX_NAME),
        "stages": clean,
    }


def validate_role(role: object) -> dict:
    """A clean role template with its skills, or INVALID_INPUT naming the field."""
    if not isinstance(role, dict):
        raise _bad("the role must be an object")
    return {
        "id": _identifier(role.get("id"), "id", required=False),
        "scope_id": _identifier(role.get("scope_id"), "scope_id"),
        "slug": _slug(role["slug"]) if role.get("slug") is not None else "",
        "name": _text(role.get("name"), "name", MAX_NAME),
        "level": _text(role.get("level"), "level", MAX_LEVEL),
        "goal": _text(role.get("goal"), "goal", MAX_GOAL),
        "responsibility": _text(role.get("responsibility"), "responsibility", MAX_RESPONSIBILITY),
        "reports_to_level": _text(role.get("reports_to_level"), "reports_to_level", MAX_LEVEL),
        "skills": _identifiers(role.get("skills", []), "skills", MAX_SKILLS),
    }


def validate_stage_ref(value: object) -> dict:
    if not isinstance(value, dict):
        raise _bad("stage_ref must be an object with a team_id and a position")
    position = value.get("position")
    if isinstance(position, bool) or not isinstance(position, int) or position < 1:
        raise _bad("stage_ref position must be a positive whole number")
    return {"team_id": _identifier(value.get("team_id"), "stage_ref team_id"), "position": position}


def validate_task(task: object) -> dict:
    """A clean task template, or INVALID_INPUT naming the field."""
    if not isinstance(task, dict):
        raise _bad("the task must be an object")
    kind = task.get("kind")
    if kind not in TASK_KINDS:
        raise _bad("kind must be one of " + ", ".join(TASK_KINDS))
    retry_max = task.get("retry_max", 0)
    if isinstance(retry_max, bool) or not isinstance(retry_max, int) or retry_max < 0 or retry_max > 20:
        raise _bad("retry_max must be an integer between 0 and 20")
    reviewer_raw = task.get("reviewer_role_id")
    reviewer_role_id = None if reviewer_raw in (None, "") else _identifier(reviewer_raw, "reviewer_role_id")
    validation_rules = _texts(
        task.get("validation_rules", []), "validation_rules", MAX_ACCEPTANCE, MAX_ACCEPTANCE_ITEM, required=False,
    )
    return {
        "id": _identifier(task.get("id"), "id", required=False),
        "scope_id": _identifier(task.get("scope_id"), "scope_id"),
        "slug": _slug(task["slug"]) if task.get("slug") is not None else "",
        "role_id": _identifier(task.get("role_id"), "role_id"),
        "objective": _text(task.get("objective"), "objective", MAX_OBJECTIVE),
        "input": _text(task.get("input"), "input", MAX_TASK_INPUT),
        "output_schema": _text(task.get("output_schema"), "output_schema", MAX_OUTPUT_SCHEMA),
        "acceptance_criteria": _texts(task.get("acceptance_criteria"), "acceptance_criteria", MAX_ACCEPTANCE, MAX_ACCEPTANCE_ITEM),
        "stage_ref": validate_stage_ref(task.get("stage_ref")),
        "kind": kind,
        "skills": _identifiers(task.get("skills", []), "skills", MAX_SKILLS),
        "retry_max": retry_max,
        "reviewer_role_id": reviewer_role_id,
        "validation_rules": validation_rules,
    }


def validate_workflow(workflow: object) -> dict:
    """A clean workflow with ordered steps, unique keys and earlier-only dependencies, or INVALID_INPUT naming the field."""
    if not isinstance(workflow, dict):
        raise _bad("the workflow must be an object")
    kind = workflow.get("kind")
    if not isinstance(kind, str) or not kind or len(kind) > MAX_KIND or not SLUG_PATTERN.match(kind):
        raise _bad(f"kind must be lowercase letters, digits and hyphens, at most {MAX_KIND} characters")
    steps = workflow.get("steps")
    if not isinstance(steps, list) or not steps:
        raise _bad("steps is required")
    if len(steps) > MAX_STEPS:
        raise _bad(f"steps must be a list of at most {MAX_STEPS} steps")
    clean: list[dict] = []
    seen: list[str] = []
    for index, step in enumerate(steps, 1):
        if not isinstance(step, dict):
            raise _bad(f"step {index} must be an object")
        key = step.get("key")
        if not isinstance(key, str) or not key or len(key) > MAX_STEP_KEY or not SLUG_PATTERN.match(key):
            raise _bad(f"step {index} key must be lowercase letters, digits and hyphens, at most {MAX_STEP_KEY} characters")
        if key in seen:
            raise _bad(f"step {index} repeats the key {key}")
        depends_on = _identifiers(step.get("depends_on", []), f"step {index} depends_on", MAX_DEPENDENCIES)
        for dependency in depends_on:
            if dependency not in seen:
                raise _bad(f"step {index} depends on a step that is not earlier: {dependency}")
        seen.append(key)
        clean.append({"key": key, "task_id": _identifier(step.get("task_id"), f"step {index} task_id"), "depends_on": depends_on})
    return {
        "id": _identifier(workflow.get("id"), "id", required=False),
        "scope_id": _identifier(workflow.get("scope_id"), "scope_id"),
        "slug": _slug(workflow["slug"]) if workflow.get("slug") is not None else "",
        "name": _text(workflow.get("name"), "name", MAX_WORKFLOW_NAME),
        "kind": kind,
        "steps": clean,
    }
