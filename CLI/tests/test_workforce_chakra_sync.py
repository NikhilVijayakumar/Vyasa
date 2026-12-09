"""Opt-in Chakra CLI sync: unconfigured status, idempotent push, pull with quarantine, Chakra unavailable."""

import io
import json
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.chakra.client import CHAKRA_UNAVAILABLE
from vyasa.adapters.cli.main import OK, main
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import operations, workforce_chakra_sync
from vyasa.application.indexing.store import index_path
from vyasa.domain.index import IndexStoreError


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


def test_migration_0025_from_0024(tmp_path):
    migrations_dir = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    old_steps = tmp_path / "old-migrations"
    old_steps.mkdir()
    for file in sorted(migrations_dir.glob("*.sql")):
        if int(file.name[:4]) <= 24:
            shutil.copy(file, old_steps / file.name)
    db_path = tmp_path / "legacy.sqlite3"
    old = open_index(db_path, migrations=old_steps)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 24
    old.close()
    upgraded = open_index(db_path)
    assert upgraded.execute("PRAGMA user_version").fetchone()[0] >= 25
    assert "workforce_chakra_sync" in {r[0] for r in upgraded.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    upgraded.close()


def test_chakra_status_push_idempotent_and_pull(ws):
    environ, root = ws
    scope_id = operations.workforce_scope_save(environ, root, {
        "slug": "desktop", "name": "Desktop", "objective": "Deliver", "technologies": ["electron"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "build", "position": 1, "output": "app"}],
    })["data"]["id"]
    role_id = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "dev", "name": "Dev", "level": "senior",
        "goal": "Code", "responsibility": "Build", "reports_to_level": "lead", "skills": [],
    })["data"]["id"]
    t_id = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "build", "role_id": role_id, "objective": "Build",
        "input": "Spec", "output_schema": "App", "acceptance_criteria": ["Runs"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "work", "skills": [],
    })["data"]["id"]
    wf = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "flow", "name": "Flow", "kind": "delivery",
        "steps": [{"key": "build", "task_id": t_id, "depends_on": []}],
    })["data"]
    wf_full = operations.workforce_workflow_get(environ, root, wf["id"])["data"]
    operations.workforce_workflow_approve(environ, root, wf["id"], wf_full["hash"])
    operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": "grace", "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "Code", "backstory": "Dev", "skills": [],
    })
    plan = operations.workforce_project_plan(environ, root, {
        "scope_id": scope_id, "workflow_id": wf["id"], "name": "Alpha",
    })["data"]
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    run_id = operations.workforce_run_start(environ, root, started["tasks"][0]["task_id"], "claude")["data"]["run_id"]
    operations.workforce_run_submit(environ, run_id, {
        "outcome": "completed", "output": "Done", "evidence": [], "elapsed_ms": 1000, "model": "claude-sonnet-4",
    })

    # Unconfigured status succeeds without error; push fails with CHAKRA_UNAVAILABLE
    st0 = operations.workforce_chakra_status(environ, root, scope_id)["data"]
    assert st0["configured"] is False and st0["pending_runs"] == 1
    assert code_of(lambda: operations.workforce_chakra_push(environ, root, scope_id, "vyasa")) == CHAKRA_UNAVAILABLE

    # Simulated Chakra transport: first push sends 1 run; second push sends 0
    sent = []

    def fake_transport(group, command, payload):
        sent.append((group, command, payload))
        return {"ok": True}

    conn = open_index(index_path(environ))
    try:
        p1 = workforce_chakra_sync.chakra_push(environ, root, conn, scope_id, "vyasa", transport=fake_transport)
        assert p1["pushed"]["runs"] == 1 and p1["pushed"]["employees"] == 1
        p2 = workforce_chakra_sync.chakra_push(environ, root, conn, scope_id, "vyasa", transport=fake_transport)
        assert p2["pushed"]["runs"] == 0 and p2["pushed"]["employees"] == 0
        conn.commit()
    finally:
        conn.close()

    st1 = operations.workforce_chakra_status(environ, root, scope_id)["data"]
    assert st1["pending_runs"] == 0 and st1["last_synced_at"] is not None

    # Pull from Chakra transport imports skills cleanly
    def fake_pull(group, command, payload):
        return {
            "schema_version": "chakra-bundle/1",
            "scope": {"id": scope_id, "name": "Desktop", "objective": "Deliver", "technologies": []},
            "skills": [{"id": "chakra-skill", "title": "Chakra Skill", "description": "D", "instructions": "I", "files": []}],
        }

    conn = open_index(index_path(environ))
    try:
        pulled = workforce_chakra_sync.chakra_pull(environ, root, conn, scope_id, "vyasa", transport=fake_pull)
        assert pulled["imported"]["skills"] == 1 and pulled["quarantine"] == []
    finally:
        conn.close()

    # CLI status check
    out = io.StringIO()
    assert main(["workforce", "chakra", "status", "--root", root, "--scope", scope_id], environ=environ, out=out) == OK
    assert json.loads(out.getvalue())["data"]["pending_runs"] == 0
