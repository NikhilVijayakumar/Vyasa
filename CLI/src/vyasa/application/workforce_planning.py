"""Local workforce project planning: preview, idempotent start, and project/task read models.

Plans are previewed without creating projects or tasks; confirmation writes one project and one
task per workflow step in a single SQLite transaction. Nothing here starts an agent or writes a repository.
"""
from __future__ import annotations

import json
import sqlite3
import uuid

from vyasa.application import workforce, workforce_employees
from vyasa.application import workforce_files as files
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce_plan import (
    MAX_PLAN_ID,
    WORKFLOW_NOT_APPROVED,
    request_key,
    resolve_plan,
    validate_plan_request,
)

PLANNING_SCHEMA = 22


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def ready(connection: sqlite3.Connection | None) -> bool:
    """False for no index or one older than migration 0022 (a read never migrates)."""
    return connection is not None and connection.execute("PRAGMA user_version").fetchone()[0] >= PLANNING_SCHEMA


def _task_row(row: sqlite3.Row) -> dict:
    return {
        "task_id": row["task_id"],
        "project_id": row["project_id"],
        "step_key": row["step_key"],
        "task_template_id": row["task_template_id"],
        "role_id": row["role_id"],
        "assignee_id": row["assignee_id"],
        "status": row["status"],
        "depends_on": json.loads(row["depends_on"]),
    }


def _project_tasks(connection: sqlite3.Connection, project_id: str) -> list[dict]:
    rows = connection.execute(
        "SELECT task_id, project_id, step_key, task_template_id, role_id, assignee_id, status, depends_on"
        " FROM workforce_tasks WHERE project_id = ? ORDER BY rowid",
        (project_id,),
    ).fetchall()
    return [_task_row(r) for r in rows]


def _existing_project_response(connection: sqlite3.Connection, root: str, req_key: str) -> dict | None:
    row = connection.execute(
        "SELECT project_id, request_key, status FROM workforce_projects WHERE root = ? AND request_key = ?",
        (str(root), req_key),
    ).fetchone()
    if row is None:
        return None
    return {
        "project_id": row["project_id"],
        "request_key": row["request_key"],
        "status": row["status"],
        "tasks": _project_tasks(connection, row["project_id"]),
    }


def plan_project(environ, root: str, connection: sqlite3.Connection, request: object) -> dict:
    clean = validate_plan_request(request)
    scope_id = clean["scope_id"]
    loaded = workforce._load_scope(environ, root, scope_id, connection)
    workflow = next((w for w in loaded["workflows"] if w["id"] == clean["workflow_id"]), None)
    if workflow is None:
        raise _bad("no workflow has that id in scope " + scope_id)
    if workflow["status"] != "approved":
        raise IndexStoreError(WORKFLOW_NOT_APPROVED, f"workflow {workflow['id']} is not approved")

    employees, _ = workforce_employees._read_scope_employees(environ, root, scope_id)
    tasks_by_id = {t["id"]: t for t in loaded["tasks"]}
    resolved = resolve_plan(workflow, tasks_by_id, employees, clean["assignments"], scope_id)

    req_key = request_key(root, scope_id, workflow["id"], workflow["hash"], clean["name"])
    existing = connection.execute(
        "SELECT project_id FROM workforce_projects WHERE root = ? AND request_key = ?",
        (str(root), req_key),
    ).fetchone()

    plan_id = uuid.uuid4().hex
    payload = {
        "name": clean["name"],
        "tasks": resolved["tasks"],
        "missing_roles": resolved["missing_roles"],
        "ambiguous_roles": resolved["ambiguous_roles"],
        "blocked": resolved["blocked"],
    }
    connection.execute(
        "INSERT INTO workforce_plans (plan_id, root, scope_id, workflow_id, workflow_hash, request_key, payload, used, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)",
        (plan_id, str(root), scope_id, workflow["id"], workflow["hash"], req_key, json.dumps(payload), workforce._now()),
    )

    result = {
        "plan_id": plan_id,
        "request_key": req_key,
        "workflow": {"id": workflow["id"], "hash": workflow["hash"]},
        "name": clean["name"],
        "tasks": [] if existing is not None else resolved["tasks"],
        "missing_roles": resolved["missing_roles"],
        "ambiguous_roles": resolved["ambiguous_roles"],
        "blocked": resolved["blocked"],
    }
    if existing is not None:
        result["already_exists"] = existing["project_id"]
    return result


def start_project(environ, connection: sqlite3.Connection, plan_id: object) -> dict:
    if not isinstance(plan_id, str) or not plan_id.strip() or len(plan_id) > MAX_PLAN_ID:
        raise _bad("plan_id is required")
    plan = connection.execute("SELECT * FROM workforce_plans WHERE plan_id = ?", (plan_id.strip(),)).fetchone()
    if plan is None:
        raise _bad("no plan has that id")

    root = plan["root"]
    req_key = plan["request_key"]
    if plan["used"]:
        existing = _existing_project_response(connection, root, req_key)
        if existing is not None:
            return existing

    payload = json.loads(plan["payload"])
    if payload.get("blocked"):
        raise _bad("the plan is blocked and cannot be started")

    loaded = workforce._load_scope(environ, root, plan["scope_id"], connection)
    workflow = next((w for w in loaded["workflows"] if w["id"] == plan["workflow_id"]), None)
    if workflow is None or workflow["hash"] != plan["workflow_hash"] or workflow["status"] != "approved":
        raise _bad(f"workflow {plan['workflow_id']} changed or is no longer approved; create a new plan")

    existing = _existing_project_response(connection, root, req_key)
    if existing is not None:
        connection.execute("UPDATE workforce_plans SET used = 1 WHERE plan_id = ?", (plan["plan_id"],))
        return existing

    project_id = uuid.uuid4().hex
    now = workforce._now()
    step_to_task = {step["step_key"]: f"{project_id}.{step['step_key']}" for step in payload["tasks"]}
    try:
        connection.execute("BEGIN")
        connection.execute(
            "INSERT INTO workforce_projects (project_id, root, scope_id, workflow_id, workflow_hash, request_key, name, status, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, 'started', ?)",
            (project_id, root, plan["scope_id"], plan["workflow_id"], plan["workflow_hash"], req_key, payload["name"], now),
        )
        for step in payload["tasks"]:
            deps = [step_to_task[dep] for dep in step["depends_on"]]
            connection.execute(
                "INSERT INTO workforce_tasks (task_id, project_id, root, step_key, task_template_id, role_id, assignee_id, status, depends_on, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)",
                (step_to_task[step["step_key"]], project_id, root, step["step_key"], step["task_template_id"],
                 step["role_id"], step["assignee_id"], json.dumps(deps), now),
            )
        connection.execute("UPDATE workforce_plans SET used = 1 WHERE plan_id = ?", (plan["plan_id"],))
        connection.execute("COMMIT")
    except sqlite3.Error as error:
        try:
            connection.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        raise IndexStoreError(INTERNAL_ERROR, "The project could not be started.") from error

    return {
        "project_id": project_id,
        "request_key": req_key,
        "status": "started",
        "tasks": _project_tasks(connection, project_id),
    }


def list_projects(connection: sqlite3.Connection | None, root: str, scope_id: object = None) -> list[dict]:
    if not ready(connection):
        return []
    assert connection is not None
    params: list[str] = [str(root)]
    where = "p.root = ?"
    if scope_id is not None:
        where += " AND p.scope_id = ?"
        params.append(files.safe_id(scope_id))
    rows = connection.execute(
        f"SELECT p.project_id, p.scope_id, p.workflow_id, p.name, p.status, p.created_at,"
        f" COUNT(t.task_id) AS task_count"
        f" FROM workforce_projects p LEFT JOIN workforce_tasks t ON t.project_id = p.project_id"
        f" WHERE {where} GROUP BY p.project_id ORDER BY p.created_at, p.project_id",
        tuple(params),
    ).fetchall()
    return [dict(r) for r in rows]


def get_project(connection: sqlite3.Connection | None, root: str, project_id: object) -> dict:
    if not ready(connection) or not isinstance(project_id, str) or not project_id.strip():
        raise _bad("no project has that id")
    assert connection is not None
    row = connection.execute(
        "SELECT project_id, scope_id, workflow_id, workflow_hash, request_key, name, status, created_at"
        " FROM workforce_projects WHERE root = ? AND project_id = ?",
        (str(root), project_id.strip()),
    ).fetchone()
    if row is None:
        raise _bad("no project has that id")
    return {**dict(row), "tasks": _project_tasks(connection, row["project_id"])}


def list_tasks(connection: sqlite3.Connection | None, root: str, project_id: object = None) -> list[dict]:
    if not ready(connection):
        return []
    assert connection is not None
    params: list[str] = [str(root)]
    where = "root = ?"
    if project_id is not None:
        if not isinstance(project_id, str) or not project_id.strip():
            raise _bad("project_id must be text")
        where += " AND project_id = ?"
        params.append(project_id.strip())
    rows = connection.execute(
        f"SELECT task_id, project_id, step_key, task_template_id, role_id, assignee_id, status, depends_on"
        f" FROM workforce_tasks WHERE {where} ORDER BY rowid",
        tuple(params),
    ).fetchall()
    return [_task_row(r) for r in rows]


def get_task(connection: sqlite3.Connection | None, root: str, task_id: object) -> dict:
    if not ready(connection) or not isinstance(task_id, str) or not task_id.strip():
        raise _bad("no task has that id")
    assert connection is not None
    row = connection.execute(
        "SELECT task_id, project_id, step_key, task_template_id, role_id, assignee_id, status, depends_on"
        " FROM workforce_tasks WHERE root = ? AND task_id = ?",
        (str(root), task_id.strip()),
    ).fetchone()
    if row is None:
        raise _bad("no task has that id")
    proj = connection.execute(
        "SELECT project_id, scope_id, workflow_id, name, status FROM workforce_projects WHERE project_id = ?",
        (row["project_id"],),
    ).fetchone()
    return {**_task_row(row), "project": dict(proj) if proj is not None else None}
