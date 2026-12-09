"""Local workforce portfolio: read-only projection, links, role coverage, approvals, task progress, missing evidence, freshness."""

import io
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.cli.main import INDEX, OK, main
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import operations
from vyasa.application.indexing.store import index_path
from vyasa.domain.index import INVALID_INPUT, IndexStoreError


def code_of(call):
    with pytest.raises(IndexStoreError) as error:
        call()
    return error.value.code


@pytest.fixture
def ws(env):  # noqa: F811
    environ, root = env
    connection = open_index(index_path(environ))
    when = (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    store(connection, make_run([seen("proj-a", commit=when)], root=root), owner="t")
    indexed_id = connection.execute("SELECT project_id FROM projects LIMIT 1").fetchone()[0]
    connection.close()
    return environ, str(root), indexed_id


def test_portfolio_empty_unknown_scope_and_limit_validation(ws):
    environ, root, _ = ws
    empty = operations.workforce_portfolio_list(environ, root)["data"]
    assert empty["scopes"] == [] and empty["total"] == 0 and empty["truncated"] is False
    assert empty["index_freshness"] in ("current", "stale", "partial", "unknown")

    assert code_of(lambda: operations.workforce_portfolio_list(environ, root, 0)) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_portfolio_list(environ, root, 201)) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_portfolio_get(environ, root, "no-such-scope")) == INVALID_INPUT


def test_portfolio_projection_links_roles_approvals_tasks_and_missing_evidence(ws):
    environ, root, indexed_id = ws

    operations.skill_save(environ, root, {
        "id": "okf-capture", "title": "OKF", "description": "D", "instructions": "I", "files": [],
    })
    scope_id = operations.workforce_scope_save(environ, root, {
        "slug": "desktop", "name": "Desktop", "objective": "Deliver",
        "technologies": ["electron"], "project_ids": [indexed_id, "missing-proj"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "design", "position": 1, "output": "spec"}, {"name": "build", "position": 2, "output": "app"}],
    })["data"]["id"]
    role_covered = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "author", "name": "Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Spec", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    role_uncovered = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "reviewer", "name": "Reviewer", "level": "senior",
        "goal": "Review", "responsibility": "Review", "reports_to_level": "lead", "skills": [],
    })["data"]["id"]

    # One active employee for author, one retired employee for reviewer
    emp_active = operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": "grace", "team_id": team_id, "role_id": role_covered,
        "name": "Grace", "goal": "G", "backstory": "B", "skills": [],
    })["data"]["id"]
    emp_retired = operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": "ada", "team_id": team_id, "role_id": role_uncovered,
        "name": "Ada", "goal": "G", "backstory": "B", "skills": [],
    })["data"]["id"]
    operations.workforce_employee_retire(environ, root, emp_retired)

    t_design = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "design", "role_id": role_covered, "objective": "Design",
        "input": "Req", "output_schema": "Spec", "acceptance_criteria": ["Clear"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "work", "skills": [],
    })["data"]["id"]
    t_build = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "build", "role_id": role_covered, "objective": "Build",
        "input": "Spec", "output_schema": "App", "acceptance_criteria": ["Runs"],
        "stage_ref": {"team_id": team_id, "position": 2}, "kind": "work", "skills": [],
    })["data"]["id"]

    wf_ok = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "flow-ok", "name": "Flow OK", "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": t_design, "depends_on": []},
            {"key": "build", "task_id": t_build, "depends_on": ["design"]},
        ],
    })["data"]
    wf_ok_full = operations.workforce_workflow_get(environ, root, wf_ok["id"])["data"]
    operations.workforce_workflow_approve(environ, root, wf_ok["id"], wf_ok_full["hash"])

    wf_draft = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "flow-draft", "name": "Flow Draft", "kind": "delivery",
        "steps": [{"key": "design", "task_id": t_design, "depends_on": []}],
    })["data"]

    # Plan and start wf_ok; complete design with empty evidence -> no_evidence; leave build pending
    plan = operations.workforce_project_plan(environ, root, {
        "scope_id": scope_id, "workflow_id": wf_ok["id"], "name": "Alpha",
    })["data"]
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    task_design_id = started["tasks"][0]["task_id"]
    task_build_id = started["tasks"][1]["task_id"]

    run_id = operations.workforce_run_start(environ, root, task_design_id, "claude")["data"]["run_id"]
    operations.workforce_run_submit(environ, run_id, {
        "outcome": "completed", "output": "Done", "evidence": [],
    })

    # Read portfolio via operations and CLI; verify repeated reads agree
    p1 = operations.workforce_portfolio_get(environ, root, scope_id)["data"]
    p2 = operations.workforce_portfolio_get(environ, root, scope_id)["data"]
    assert p1 == p2
    assert p1["project_links"] == {"linked": 2, "resolved": 1, "missing": 1}
    assert p1["projects"][0]["project_id"] == indexed_id
    assert p1["missing_projects"] == [{"project_id": "missing-proj", "reason": "not_indexed"}]
    assert p1["employees"] == {"active": 1, "retired": 1}
    assert p1["uncovered_roles"] == [{"role_id": role_uncovered, "name": "Reviewer", "reason": "no_active_employee"}]
    assert p1["workflows"] == {"total": 2, "approved": 1, "unapproved": 1, "unapproved_ids": [wf_draft["id"]]}
    assert p1["tasks"] == {"total": 2, "pending": 1, "in_progress": 0, "done": 1, "blocked": 0}
    assert p1["missing_evidence"] == [{"task_id": task_design_id, "project_id": started["project_id"], "status": "done", "reason": "no_evidence"}]
    assert p1["missing_evidence_count"] == 1 and p1["missing_evidence_truncated"] is False
    assert all(item["task_id"] != task_build_id for item in p1["missing_evidence"])

    # CLI list & get
    out = io.StringIO()
    assert main(["workforce", "portfolio", "list", "--root", root, "--limit", "1"], environ=environ, out=out) == OK
    listed = json.loads(out.getvalue())["data"]
    assert listed["total"] == 1 and listed["truncated"] is False and listed["scopes"][0]["missing_evidence_count"] == 1

    out = io.StringIO()
    assert main(["workforce", "portfolio", "get", "--root", root, "--id", scope_id], environ=environ, out=out) == OK
    assert json.loads(out.getvalue())["data"]["scope"]["scope_id"] == scope_id
