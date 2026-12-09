"""Chakra parity: model/split tokens/attempt, human assignment, sprints/rollover, timesheet/sprint reports."""

import io
import json
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.cli.main import OK, main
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
    connection.close()
    return environ, str(root)


def _seed_hybrid_workflow(environ, root):
    scope_id = operations.workforce_scope_save(environ, root, {
        "slug": "hybrid", "name": "Hybrid", "objective": "Deliver", "technologies": ["python"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "spec", "position": 1, "output": "spec"}, {"name": "build", "position": 2, "output": "code"}],
    })["data"]["id"]
    role_spec = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "reviewer", "name": "Reviewer", "level": "lead",
        "goal": "Approve specs", "responsibility": "Review", "reports_to_level": "owner", "skills": [],
    })["data"]["id"]
    role_dev = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "dev", "name": "Dev", "level": "senior",
        "goal": "Code", "responsibility": "Build", "reports_to_level": "lead", "skills": [],
    })["data"]["id"]
    t_spec = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "spec", "role_id": role_spec, "objective": "Approve",
        "input": "Req", "output_schema": "OK", "acceptance_criteria": ["Approved"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "review", "skills": [],
        "retry_max": 2, "reviewer_role_id": role_spec, "validation_rules": ["no-vague-scope"],
    })["data"]["id"]
    t_build = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "build", "role_id": role_dev, "objective": "Build",
        "input": "OK", "output_schema": "App", "acceptance_criteria": ["Tests pass"],
        "stage_ref": {"team_id": team_id, "position": 2}, "kind": "work", "skills": [],
    })["data"]["id"]
    wf = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "flow", "name": "Flow", "kind": "delivery",
        "steps": [
            {"key": "spec", "task_id": t_spec, "depends_on": []},
            {"key": "build", "task_id": t_build, "depends_on": ["spec"]},
        ],
    })["data"]
    wf_full = operations.workforce_workflow_get(environ, root, wf["id"])["data"]
    operations.workforce_workflow_approve(environ, root, wf["id"], wf_full["hash"])

    emp_id = operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": "grace", "team_id": team_id, "role_id": role_dev,
        "name": "Grace", "goal": "Code", "backstory": "Dev", "skills": [],
    })["data"]["id"]
    return scope_id, wf["id"], emp_id


def test_migration_0024_from_0023(tmp_path):
    migrations_dir = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    old_steps = tmp_path / "old-migrations"
    old_steps.mkdir()
    for file in sorted(migrations_dir.glob("*.sql")):
        if int(file.name[:4]) <= 23:
            shutil.copy(file, old_steps / file.name)
    db_path = tmp_path / "legacy.sqlite3"
    old = open_index(db_path, migrations=old_steps)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 23
    old.close()
    upgraded = open_index(db_path)
    assert upgraded.execute("PRAGMA user_version").fetchone()[0] >= 24
    assert "workforce_sprints" in {r[0] for r in upgraded.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    upgraded.close()


def test_human_assignment_extended_telemetry_sprints_and_reports(ws):
    environ, root = ws
    scope_id, wf_id, emp_id = _seed_hybrid_workflow(environ, root)

    # Plan assigns "spec" to "human" (no AI employee for role_spec!) and "build" auto-resolves to emp_id
    plan = operations.workforce_project_plan(environ, root, {
        "scope_id": scope_id, "workflow_id": wf_id, "name": "Hybrid Proj",
        "assignments": {"spec": "human"},
    })["data"]
    assert plan["blocked"] is False
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    t_spec_id = started["tasks"][0]["task_id"]
    t_build_id = started["tasks"][1]["task_id"]
    assert started["tasks"][0]["assignee_id"] == "human"
    assert started["tasks"][1]["assignee_id"] == emp_id

    # Create two sprints, start s1, plan tasks to s1 with estimate_h and priority
    s1 = operations.workforce_sprint_create(environ, root, {"scope_id": scope_id, "name": "Sprint 1"})["data"]["sprint_id"]
    s2 = operations.workforce_sprint_create(environ, root, {"scope_id": scope_id, "name": "Sprint 2"})["data"]["sprint_id"]
    operations.workforce_sprint_start(environ, root, s1)
    assert code_of(lambda: operations.workforce_sprint_start(environ, root, s2)) == INVALID_INPUT

    operations.workforce_task_plan(environ, root, t_spec_id, sprint_id=s1, estimate_h=0.5, priority=1)
    operations.workforce_task_plan(environ, root, t_build_id, sprint_id=s1, estimate_h=2.0, priority=2)

    # Human completes spec run (30 min = 1800000 ms, no tokens -> null)
    r_human = operations.workforce_run_start(environ, root, t_spec_id, "human")["data"]["run_id"]
    sub_human = operations.workforce_run_submit(environ, r_human, {
        "outcome": "completed", "output": "Spec approved by owner", "evidence": [], "elapsed_ms": 1_800_000,
    })["data"]
    assert sub_human["duration_s"] == 1800.0
    assert sub_human["tokens_in"] is None and sub_human["tokens_out"] is None and sub_human["attempt"] == 1

    # AI runs build: attempt 1 fails, attempt 2 succeeds with model + split tokens
    r_ai_1 = operations.workforce_run_start(environ, root, t_build_id, "claude")["data"]["run_id"]
    operations.workforce_run_submit(environ, r_ai_1, {
        "outcome": "failed", "output": "Test failed", "evidence": [], "elapsed_ms": 900_000, "model": "claude-sonnet-4", "tokens_in": 500, "tokens_out": 200,
    })
    r_ai_2 = operations.workforce_run_start(environ, root, t_build_id, "claude")["data"]["run_id"]
    sub_ai_2 = operations.workforce_run_submit(environ, r_ai_2, {
        "outcome": "completed", "output": "Fixed and passing", "evidence": [], "elapsed_ms": 2_700_000, "model": "claude-sonnet-4", "tokens_in": 800, "tokens_out": 400,
    })["data"]
    assert sub_ai_2["attempt"] == 2 and sub_ai_2["tokens"] == 1200 and sub_ai_2["model"] == "claude-sonnet-4"

    # Timesheet report (person)
    ts = operations.workforce_report_timesheet(environ, root, "person")["data"]
    assert ts["total_hours"] == 1.5  # 0.5h human + 1.0h AI
    by_key = {g["key"]: g for g in ts["groups"]}
    assert by_key["human"]["hours"] == 0.5 and by_key["human"]["tokens"] == 0
    assert by_key[emp_id]["hours"] == 1.0 and by_key[emp_id]["tokens_in"] == 1300 and by_key[emp_id]["tokens_out"] == 600

    # Sprint report & close rollover
    sr = operations.workforce_report_sprint(environ, root, s1)["data"]
    assert sr["tasks_total"] == 2 and sr["tasks_done"] == 2 and sr["estimate_h"] == 2.5 and sr["logged_hours"] == 1.5

    # Close s1 carrying unfinished tasks to s2 (0 moved since both done)
    closed = operations.workforce_sprint_close(environ, root, s1, carry_to=s2)["data"]
    assert closed["status"] == "closed" and closed["moved"] == 0

    # CLI check for report timesheet
    out = io.StringIO()
    assert main(["workforce", "report", "timesheet", "--root", root, "--group-by", "sprint"], environ=environ, out=out) == OK
    assert json.loads(out.getvalue())["data"]["total_hours"] == 1.5
