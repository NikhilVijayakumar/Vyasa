"""Local workforce portfolio: read-only projection over definitions, employees, planning, runs, and index freshness.

Computes every count and gap on read; stores no snapshot, writes nothing, and never refreshes or scans.
"""
from __future__ import annotations

import json
import sqlite3

from vyasa.application import workforce, workforce_briefs, workforce_employees, workforce_planning
from vyasa.application import workforce_files as files
from vyasa.application.indexing import store
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

MISSING_EVIDENCE_CAP = 100


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def _index_freshness(connection: sqlite3.Connection | None) -> str:
    if connection is None:
        return "unknown"
    try:
        return store.freshness(connection)
    except sqlite3.Error:
        return "unknown"


def _resolve_linked_projects(connection: sqlite3.Connection | None, project_ids: list[str]) -> tuple[list[dict], list[dict]]:
    if not project_ids:
        return [], []
    by_id: dict[str, dict] = {}
    if connection is not None:
        try:
            marks = ",".join("?" for _ in project_ids)
            rows = connection.execute(
                f"SELECT project_id, display_name, state, identity_status FROM projects WHERE project_id IN ({marks})",
                tuple(project_ids),
            ).fetchall()
            by_id = {
                r["project_id"]: {
                    "project_id": r["project_id"],
                    "name": r["display_name"],
                    "state": r["state"],
                    "identity_status": r["identity_status"],
                }
                for r in rows
            }
        except sqlite3.Error:
            by_id = {}
    resolved: list[dict] = []
    missing: list[dict] = []
    for pid in project_ids:
        if pid in by_id:
            resolved.append(by_id[pid])
        else:
            missing.append({"project_id": pid, "reason": "not_indexed"})
    return resolved, missing


def _scope_projection(environ, root: str, scope_id: str, connection: sqlite3.Connection | None) -> dict:
    loaded = workforce._load_scope(environ, root, scope_id, connection)
    scope = loaded["scope"]
    resolved_projects, missing_projects = _resolve_linked_projects(connection, scope["project_ids"])

    employees, _ = workforce_employees._read_scope_employees(environ, root, scope_id)
    active_emp = sum(1 for e in employees.values() if e["status"] == "active")
    retired_emp = sum(1 for e in employees.values() if e["status"] == "retired")
    active_by_role: dict[str, int] = {}
    for emp in employees.values():
        if emp["status"] == "active":
            active_by_role[emp["role_id"]] = active_by_role.get(emp["role_id"], 0) + 1

    roles_list: list[dict] = []
    uncovered_roles: list[dict] = []
    for role in loaded["roles"]:
        count = active_by_role.get(role["id"], 0)
        covered = count > 0
        roles_list.append({"role_id": role["id"], "name": role["name"], "active_employees": count, "covered": covered})
        if not covered:
            uncovered_roles.append({"role_id": role["id"], "name": role["name"], "reason": "no_active_employee"})

    workflows = loaded["workflows"]
    approved_wf = sum(1 for w in workflows if w["status"] == "approved")
    unapproved_ids = [w["id"] for w in workflows if w["status"] != "approved"]

    projects_started = 0
    task_counts = {"total": 0, "pending": 0, "in_progress": 0, "done": 0, "blocked": 0}
    missing_evidence: list[dict] = []

    if workforce_planning.ready(connection):
        assert connection is not None
        projects_started = connection.execute(
            "SELECT COUNT(*) FROM workforce_projects WHERE root = ? AND scope_id = ?",
            (str(root), scope_id),
        ).fetchone()[0]
        task_rows = connection.execute(
            "SELECT t.task_id, t.project_id, t.status"
            " FROM workforce_tasks t JOIN workforce_projects p ON p.project_id = t.project_id"
            " WHERE p.root = ? AND p.scope_id = ? ORDER BY t.rowid",
            (str(root), scope_id),
        ).fetchall()
        for row in task_rows:
            status = row["status"]
            task_counts["total"] += 1
            if status in task_counts:
                task_counts[status] += 1

        finished = [r for r in task_rows if r["status"] in ("done", "blocked")]
        if finished and workforce_briefs.ready(connection):
            task_ids = [r["task_id"] for r in finished]
            marks = ",".join("?" for _ in task_ids)
            run_rows = connection.execute(
                f"SELECT task_id, evidence FROM workforce_runs"
                f" WHERE state = 'submitted' AND task_id IN ({marks})",
                tuple(task_ids),
            ).fetchall()
            submitted_by_task: dict[str, list[list]] = {}
            for rr in run_rows:
                submitted_by_task.setdefault(rr["task_id"], []).append(json.loads(rr["evidence"]))
            for r in finished:
                ev_lists = submitted_by_task.get(r["task_id"])
                if not ev_lists:
                    missing_evidence.append({
                        "task_id": r["task_id"], "project_id": r["project_id"],
                        "status": r["status"], "reason": "no_submitted_run",
                    })
                elif not any(len(ev) > 0 for ev in ev_lists):
                    missing_evidence.append({
                        "task_id": r["task_id"], "project_id": r["project_id"],
                        "status": r["status"], "reason": "no_evidence",
                    })
        elif finished:
            for r in finished:
                missing_evidence.append({
                    "task_id": r["task_id"], "project_id": r["project_id"],
                    "status": r["status"], "reason": "no_submitted_run",
                })

    missing_evidence_count = len(missing_evidence)
    return {
        "scope": {
            "scope_id": scope["id"],
            "name": scope["name"],
            "objective": scope["objective"],
            "technologies": scope["technologies"],
            "status": "active",
        },
        "index_freshness": _index_freshness(connection),
        "project_links": {
            "linked": len(scope["project_ids"]),
            "resolved": len(resolved_projects),
            "missing": len(missing_projects),
        },
        "projects": resolved_projects,
        "missing_projects": missing_projects,
        "employees": {"active": active_emp, "retired": retired_emp},
        "roles": roles_list,
        "uncovered_roles": uncovered_roles,
        "workflows": {
            "total": len(workflows),
            "approved": approved_wf,
            "unapproved": len(unapproved_ids),
            "unapproved_ids": unapproved_ids,
        },
        "projects_started": projects_started,
        "tasks": task_counts,
        "missing_evidence": missing_evidence[:MISSING_EVIDENCE_CAP],
        "missing_evidence_count": missing_evidence_count,
        "missing_evidence_truncated": missing_evidence_count > MISSING_EVIDENCE_CAP,
    }


def list_portfolio(environ, root: str, connection: sqlite3.Connection | None, limit: object = 100) -> dict:
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1 or limit > 200:
        raise _bad("limit must be an integer between 1 and 200")
    scope_ids = files.list_scope_ids(environ, root)
    total = len(scope_ids)
    summaries: list[dict] = []
    for sid in scope_ids[:limit]:
        try:
            proj = _scope_projection(environ, root, sid, connection)
        except IndexStoreError:
            continue
        summaries.append({
            "scope_id": proj["scope"]["scope_id"],
            "name": proj["scope"]["name"],
            "status": proj["scope"]["status"],
            "project_links": proj["project_links"],
            "employees": proj["employees"],
            "roles": {
                "total": len(proj["roles"]),
                "covered": len(proj["roles"]) - len(proj["uncovered_roles"]),
                "uncovered": len(proj["uncovered_roles"]),
            },
            "workflows": {
                "total": proj["workflows"]["total"],
                "approved": proj["workflows"]["approved"],
                "unapproved": proj["workflows"]["unapproved"],
            },
            "projects": {"started": proj["projects_started"]},
            "tasks": proj["tasks"],
            "missing_evidence_count": proj["missing_evidence_count"],
        })
    return {
        "scopes": summaries,
        "total": total,
        "truncated": total > limit,
        "index_freshness": _index_freshness(connection),
    }


def get_portfolio(environ, root: str, connection: sqlite3.Connection | None, scope_id: object) -> dict:
    identifier = files.safe_id(scope_id)
    return _scope_projection(environ, root, identifier, connection)
