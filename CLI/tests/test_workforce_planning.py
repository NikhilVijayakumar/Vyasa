"""Local workforce project planning: preview, assignment resolution, start transaction, dependencies, idempotency, CLI."""

import io
import json
import shutil
import sys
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
from vyasa.domain.workforce_plan import WORKFLOW_NOT_APPROVED


def code_of(call):
    with pytest.raises(IndexStoreError) as error:
        call()
    return error.value.code


def message_of(call):
    with pytest.raises(IndexStoreError) as error:
        call()
    return str(error.value)


@pytest.fixture
def ws(env):  # noqa: F811
    environ, root = env
    connection = open_index(index_path(environ))
    when = (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    store(connection, make_run([seen("proj-a", commit=when)], root=root), owner="t")
    connection.close()
    return environ, str(root)


def _seed_approved_workflow(environ, root):
    operations.skill_save(environ, root, {
        "id": "okf-capture", "title": "OKF", "description": "D", "instructions": "I", "files": [],
    })
    scope_id = operations.workforce_scope_save(environ, root, {
        "slug": "desktop", "name": "Desktop", "objective": "Deliver", "technologies": ["electron"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "design", "position": 1, "output": "spec"}, {"name": "build", "position": 2, "output": "app"}],
    })["data"]["id"]
    role_design = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "designer", "name": "Designer", "level": "senior",
        "goal": "Design", "responsibility": "Spec", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    role_dev = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "dev", "name": "Developer", "level": "senior",
        "goal": "Build", "responsibility": "Code", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    task_design = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "design", "role_id": role_design, "objective": "Design",
        "input": "Req", "output_schema": "Spec", "acceptance_criteria": ["Clear"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "work", "skills": [],
    })["data"]["id"]
    task_build = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "build", "role_id": role_dev, "objective": "Build",
        "input": "Spec", "output_schema": "App", "acceptance_criteria": ["Runs"],
        "stage_ref": {"team_id": team_id, "position": 2}, "kind": "work", "skills": [],
    })["data"]["id"]
    wf = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "delivery", "name": "Delivery", "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": task_design, "depends_on": []},
            {"key": "build", "task_id": task_build, "depends_on": ["design"]},
        ],
    })["data"]
    wf_full = operations.workforce_workflow_get(environ, root, wf["id"])["data"]
    operations.workforce_workflow_approve(environ, root, wf["id"], wf_full["hash"])
    return {
        "scope_id": scope_id,
        "team_id": team_id,
        "role_design": role_design,
        "role_dev": role_dev,
        "workflow_id": wf["id"],
        "workflow_hash": wf_full["hash"],
    }


def _add_employee(environ, root, scope_id, team_id, role_id, slug, name):
    return operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": slug, "team_id": team_id, "role_id": role_id,
        "name": name, "goal": "Deliver", "backstory": "Experienced", "skills": [],
    })["data"]["id"]


# -- 2.1 Migration and empty read models -----------------------------------------------------------------------

def test_migration_0022_and_empty_queries(ws, tmp_path):
    environ, root = ws
    migrations_dir = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    old_steps = tmp_path / "old-migrations"
    old_steps.mkdir()
    for file in sorted(migrations_dir.glob("*.sql")):
        if int(file.name[:4]) <= 21:
            shutil.copy(file, old_steps / file.name)
    db_path = tmp_path / "legacy.sqlite3"
    old = open_index(db_path, migrations=old_steps)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 21
    old.close()
    upgraded = open_index(db_path)
    assert upgraded.execute("PRAGMA user_version").fetchone()[0] >= 22
    tables = {r[0] for r in upgraded.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    assert {"workforce_plans", "workforce_projects", "workforce_tasks"} <= tables
    upgraded.close()

    assert operations.workforce_project_list(environ, root)["data"]["projects"] == []
    assert operations.workforce_task_list(environ, root)["data"]["tasks"] == []


# -- 2.2 & 2.3 Plan preview, approval gate, missing & ambiguous roles -------------------------------------------

def test_plan_approval_gate_missing_retired_and_ambiguous_roles(ws):
    environ, root = ws
    ids = _seed_approved_workflow(environ, root)

    # Unapproved workflow refused
    draft_wf = operations.workforce_workflow_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "draft-flow", "name": "Draft", "kind": "delivery",
        "steps": [{"key": "design", "task_id": f"{ids['scope_id']}-design-1", "depends_on": []}],
    })["data"]["id"]
    assert code_of(lambda: operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": draft_wf, "name": "P0",
    })) == WORKFLOW_NOT_APPROVED

    # Missing roles block plan and start refuses
    plan_missing = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
    })["data"]
    assert plan_missing["blocked"] is True
    assert len(plan_missing["missing_roles"]) == 2
    assert code_of(lambda: operations.workforce_project_start(environ, plan_missing["plan_id"])) == INVALID_INPUT
    assert operations.workforce_project_list(environ, root)["data"]["projects"] == []

    # Retired employee does not fill a role
    ada = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_design"], "ada", "Ada")
    operations.workforce_employee_retire(environ, root, ada)
    grace = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_design"], "grace", "Grace")
    dev1 = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_dev"], "lin", "Lin")
    dev2 = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_dev"], "bob", "Bob")

    # Two active devs -> ambiguous_roles listed, plan blocked
    plan_ambig = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
    })["data"]
    assert plan_ambig["blocked"] is True
    assert plan_ambig["missing_roles"] == []
    assert plan_ambig["ambiguous_roles"] == [{"step_key": "build", "role_id": ids["role_dev"], "candidates": sorted([dev1, dev2])}]

    # Wrong assignment (retired, wrong role, unknown step) refused
    assert code_of(lambda: operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
        "assignments": {"design": ada},
    })) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
        "assignments": {"build": grace},
    })) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
        "assignments": {"no-such-step": dev1},
    })) == INVALID_INPUT

    # Explicit assignment resolves ambiguity; no project or task created yet
    plan_ok = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "P1",
        "assignments": {"build": dev2},
    })["data"]
    assert plan_ok["blocked"] is False
    assert [(t["step_key"], t["assignee_id"]) for t in plan_ok["tasks"]] == [("design", grace), ("build", dev2)]
    assert operations.workforce_project_list(environ, root)["data"]["projects"] == []


# -- 2.4 & 2.5 Start transaction, dependencies, changed workflow, idempotency -----------------------------------

def test_start_creates_tasks_with_dependencies_and_is_idempotent(ws):
    environ, root = ws
    ids = _seed_approved_workflow(environ, root)
    grace = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_design"], "grace", "Grace")
    lin = _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_dev"], "lin", "Lin")

    plan = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "Alpha",
    })["data"]
    assert plan["blocked"] is False

    # Unknown plan fails
    assert code_of(lambda: operations.workforce_project_start(environ, "no-such-plan")) == INVALID_INPUT

    # Start creates project + 2 pending tasks with wired task_id dependencies
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    proj_id = started["project_id"]
    assert started["status"] == "started"
    assert len(started["tasks"]) == 2
    t_design, t_build = started["tasks"]
    assert t_design["status"] == "pending" and t_design["assignee_id"] == grace and t_design["depends_on"] == []
    assert t_build["status"] == "pending" and t_build["assignee_id"] == lin and t_build["depends_on"] == [t_design["task_id"]]

    # Repeat start on used plan returns existing project, no duplicates
    repeat = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    assert repeat["project_id"] == proj_id
    assert len(operations.workforce_task_list(environ, root)["data"]["tasks"]) == 2

    # New identical plan reports already_exists and offers no new tasks; starting it returns existing project
    plan_dup = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "Alpha",
    })["data"]
    assert plan_dup["already_exists"] == proj_id
    assert plan_dup["tasks"] == []
    assert operations.workforce_project_start(environ, plan_dup["plan_id"])["data"]["project_id"] == proj_id
    assert len(operations.workforce_project_list(environ, root)["data"]["projects"]) == 1

    # Different name creates a distinct project
    plan_beta = operations.workforce_project_plan(environ, root, {
        "scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "Beta",
    })["data"]
    # Edit workflow before starting Beta -> start fails naming changed workflow
    operations.workforce_workflow_save(environ, root, {
        "id": ids["workflow_id"], "scope_id": ids["scope_id"], "name": "Delivery v2", "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": f"{ids['scope_id']}-design-1", "depends_on": []},
            {"key": "build", "task_id": f"{ids['scope_id']}-build-1", "depends_on": ["design"]},
        ],
    })
    assert ids["workflow_id"] in message_of(lambda: operations.workforce_project_start(environ, plan_beta["plan_id"]))


# -- 3.2 CLI subcommands ----------------------------------------------------------------------------------------

def test_cli_project_and_task_commands(ws):
    environ, root = ws
    ids = _seed_approved_workflow(environ, root)
    _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_design"], "grace", "Grace")
    _add_employee(environ, root, ids["scope_id"], ids["team_id"], ids["role_dev"], "lin", "Lin")

    old_stdin = sys.stdin
    try:
        sys.stdin = io.StringIO(json.dumps({"scope_id": ids["scope_id"], "workflow_id": ids["workflow_id"], "name": "CLI Proj"}))
        out = io.StringIO()
        assert main(["workforce", "project", "plan", "--root", root, "--file", "-"], environ=environ, out=out) == OK
        plan_id = json.loads(out.getvalue())["data"]["plan_id"]

        out = io.StringIO()
        assert main(["workforce", "project", "start", "--plan", plan_id], environ=environ, out=out) == OK
        proj_id = json.loads(out.getvalue())["data"]["project_id"]

        out = io.StringIO()
        assert main(["workforce", "project", "get", "--root", root, "--id", proj_id], environ=environ, out=out) == OK
        tasks = json.loads(out.getvalue())["data"]["tasks"]
        assert len(tasks) == 2

        out = io.StringIO()
        assert main(["workforce", "task", "list", "--root", root, "--project", proj_id], environ=environ, out=out) == OK
        assert len(json.loads(out.getvalue())["data"]["tasks"]) == 2

        out = io.StringIO()
        assert main(["workforce", "task", "get", "--root", root, "--id", tasks[0]["task_id"]], environ=environ, out=out) == OK
        assert json.loads(out.getvalue())["data"]["project"]["project_id"] == proj_id
    finally:
        sys.stdin = old_stdin
