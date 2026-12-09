"""Chakra bundle export/import: chakra-bundle/1 round-trip, duration_s/hours, and quarantine isolation."""

import io
import json
import sys
from datetime import datetime, timedelta, timezone

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.cli.main import OK, main
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import operations
from vyasa.application.configuration.workspace_add import add_workspace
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


def test_bundle_export_import_round_trip_and_quarantine(ws, tmp_path):
    environ, root_a = ws
    root_b_path = tmp_path / "ws-b"
    root_b_path.mkdir()
    add_workspace(environ, str(root_b_path))
    root_b = str(root_b_path)

    operations.skill_save(environ, root_a, {
        "id": "okf-capture", "title": "OKF", "description": "D", "instructions": "Write OKF.", "files": [],
    })
    scope_id = operations.workforce_scope_save(environ, root_a, {
        "slug": "desktop", "name": "Desktop", "objective": "Deliver", "technologies": ["electron"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root_a, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "build", "position": 1, "output": "app"}],
    })["data"]["id"]
    role_id = operations.workforce_role_save(environ, root_a, {
        "scope_id": scope_id, "slug": "dev", "name": "Dev", "level": "senior",
        "goal": "Code", "responsibility": "Build", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    t_id = operations.workforce_task_save(environ, root_a, {
        "scope_id": scope_id, "slug": "build", "role_id": role_id, "objective": "Build",
        "input": "Spec", "output_schema": "App", "acceptance_criteria": ["Runs"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "work", "skills": ["okf-capture"],
    })["data"]["id"]
    wf = operations.workforce_workflow_save(environ, root_a, {
        "scope_id": scope_id, "slug": "flow", "name": "Flow", "kind": "delivery",
        "steps": [{"key": "build", "task_id": t_id, "depends_on": []}],
    })["data"]
    wf_full = operations.workforce_workflow_get(environ, root_a, wf["id"])["data"]
    operations.workforce_workflow_approve(environ, root_a, wf["id"], wf_full["hash"])
    emp_id = operations.workforce_employee_save(environ, root_a, {
        "scope_id": scope_id, "slug": "grace", "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "Code", "backstory": "Dev", "skills": ["okf-capture"],
    })["data"]["id"]

    plan = operations.workforce_project_plan(environ, root_a, {
        "scope_id": scope_id, "workflow_id": wf["id"], "name": "Alpha",
    })["data"]
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    sprint_id = operations.workforce_sprint_create(environ, root_a, {"scope_id": scope_id, "name": "S1"})["data"]["sprint_id"]
    operations.workforce_task_plan(environ, root_a, started["tasks"][0]["task_id"], sprint_id=sprint_id, estimate_h=1.0)
    run_id = operations.workforce_run_start(environ, root_a, started["tasks"][0]["task_id"], "claude")["data"]["run_id"]
    operations.workforce_run_submit(environ, run_id, {
        "outcome": "completed", "output": "Done", "evidence": [], "elapsed_ms": 3_600_000,
        "model": "claude-sonnet-4", "tokens_in": 600, "tokens_out": 400,
    })

    # Export bundle
    exported = operations.workforce_bundle_export(environ, root_a, scope_id)["data"]
    assert exported["schema_version"] == "chakra-bundle/1"
    assert len(exported["worklog"]) == 1
    assert exported["worklog"][0]["duration_s"] == 3600.0 and exported["worklog"][0]["hours"] == 1.0
    assert exported["worklog"][0]["model"] == "claude-sonnet-4"

    # Unsupported schema rejected
    assert code_of(lambda: operations.workforce_bundle_import(environ, root_b, {"schema_version": "bad/1", "scope": {}})) == INVALID_INPUT

    # Import into workspace B
    imp1 = operations.workforce_bundle_import(environ, root_b, exported)["data"]
    assert imp1["quarantine"] == []
    assert imp1["imported"]["workflows"] == 1 and imp1["imported"]["virtual_employees"] == 1

    # Re-importing into workspace B quarantines conflicting existing items (such as skills) without crashing
    reimport_payload = {**exported, "scope": {**exported["scope"], "id": imp1["scope_id"]}}
    imp2 = operations.workforce_bundle_import(environ, root_b, reimport_payload)["data"]
    assert imp2["imported"]["skills"] == 0
    assert any(q["kind"] == "skill" and q["reason"] == "already_exists" for q in imp2["quarantine"])

    # CLI export
    out = io.StringIO()
    assert main(["workforce", "bundle", "export", "--root", root_a, "--scope", scope_id], environ=environ, out=out) == OK
    assert json.loads(out.getvalue())["data"]["schema_version"] == "chakra-bundle/1"
