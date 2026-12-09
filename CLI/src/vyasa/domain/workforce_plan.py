"""Local workforce project planning: request keys, role assignment resolution, and preview validation.

Pure functions, no I/O. Raises ``INVALID_INPUT`` or ``WORKFLOW_NOT_APPROVED``.
"""
from __future__ import annotations

import hashlib
import json

from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import MAX_NAME, _bad, _identifier, _text

WORKFLOW_NOT_APPROVED = "WORKFLOW_NOT_APPROVED"
MAX_PLAN_ID = 64


def is_human_assignee(value: object) -> bool:
    return isinstance(value, str) and (value == "human" or (value.startswith("human:") and len(value) <= 80 and bool(value[6:].strip())))


def validate_plan_request(request: object) -> dict:
    """Validate `{scope_id, workflow_id, name, assignments?}` for `workforce.project.plan`."""
    if not isinstance(request, dict):
        raise _bad("the plan request must be an object")
    assignments_raw = request.get("assignments", {})
    if assignments_raw is None:
        assignments_raw = {}
    if not isinstance(assignments_raw, dict):
        raise _bad("assignments must be an object mapping step_key to employee_id")
    assignments: dict[str, str] = {}
    for step_key, employee_id in assignments_raw.items():
        clean_key = _identifier(step_key, "assignments step_key")
        if is_human_assignee(employee_id):
            assignments[clean_key] = str(employee_id).strip()
        else:
            assignments[clean_key] = _identifier(employee_id, f"assignments[{clean_key}]")
    return {
        "scope_id": _identifier(request.get("scope_id"), "scope_id"),
        "workflow_id": _identifier(request.get("workflow_id"), "workflow_id"),
        "name": _text(request.get("name"), "name", MAX_NAME),
        "assignments": assignments,
    }


def request_key(root: str, scope_id: str, workflow_id: str, workflow_hash: str, name: str) -> str:
    """Deterministic SHA-256 request key for idempotent project starts."""
    payload = json.dumps([str(root), scope_id, workflow_id, workflow_hash, name], separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def resolve_plan(workflow: dict, tasks_by_id: dict[str, dict], employees_by_id: dict[str, dict],
                 assignments: dict[str, str], scope_id: str) -> dict:
    """Resolve assignees for every step in an approved workflow.

    Returns ``{tasks, missing_roles, ambiguous_roles, blocked}``.
    Raises ``INVALID_INPUT`` if ``assignments`` names an unknown step, inactive employee,
    cross-scope employee, or wrong-role employee.
    """
    step_keys = {step["key"] for step in workflow["steps"]}
    for step_key in assignments:
        if step_key not in step_keys:
            raise _bad(f"assignments names an unknown step: {step_key}")

    by_role: dict[str, list[str]] = {}
    for eid in sorted(employees_by_id):
        emp = employees_by_id[eid]
        if emp["status"] == "active" and emp["scope_id"] == scope_id:
            by_role.setdefault(emp["role_id"], []).append(eid)

    planned_tasks: list[dict] = []
    missing_roles: list[dict] = []
    ambiguous_roles: list[dict] = []

    for step in workflow["steps"]:
        step_key = step["key"]
        task_tmpl = tasks_by_id.get(step["task_id"])
        if task_tmpl is None:
            raise _bad(f"step {step_key} references a missing or invalid task template: {step['task_id']}")
        role_id = task_tmpl["role_id"]
        candidates = by_role.get(role_id, [])

        chosen: str | None = None
        if step_key in assignments:
            emp_id = assignments[step_key]
            if is_human_assignee(emp_id):
                chosen = emp_id
            else:
                emp = employees_by_id.get(emp_id)
                if emp is None or emp["scope_id"] != scope_id:
                    raise IndexStoreError(INVALID_INPUT, f"step {step_key} names an employee not in scope {scope_id}: {emp_id}")
                if emp["status"] != "active":
                    raise IndexStoreError(INVALID_INPUT, f"step {step_key} names a retired employee: {emp_id}")
                if emp["role_id"] != role_id:
                    raise IndexStoreError(INVALID_INPUT, f"step {step_key} employee {emp_id} has role {emp['role_id']}, expected {role_id}")
                chosen = emp_id
        elif len(candidates) == 1:
            chosen = candidates[0]
        elif len(candidates) == 0:
            missing_roles.append({"step_key": step_key, "role_id": role_id})
        else:
            ambiguous_roles.append({"step_key": step_key, "role_id": role_id, "candidates": list(candidates)})

        planned_tasks.append({
            "step_key": step_key,
            "task_template_id": step["task_id"],
            "role_id": role_id,
            "assignee_id": chosen,
            "depends_on": list(step["depends_on"]),
        })

    blocked = bool(missing_roles or ambiguous_roles)
    return {
        "tasks": planned_tasks,
        "missing_roles": missing_roles,
        "ambiguous_roles": ambiguous_roles,
        "blocked": blocked,
    }
