"""Local workforce briefs, runs, and work records: bounded briefs, OpenSpec read-only, lifecycle, untrusted output, CLI."""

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
from vyasa.domain.workforce_brief import EARLIER_MAX_TASKS, PER_SOURCE_CAP, RUN_CLOSED, TOTAL_CAP, assemble_brief, cut_utf8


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


def _seed_started_project(environ, root, ws_dir: Path):
    operations.skill_save(environ, root, {
        "id": "okf-capture", "title": "OKF", "description": "D", "instructions": "Write OKF.",
        "files": [{"path": "scripts/run.py", "content": "print('text only')"}],
    })
    operations.skill_save(environ, root, {
        "id": "emp-skill", "title": "Emp Skill", "description": "D2", "instructions": "Be thorough.", "files": [],
    })
    scope_id = operations.workforce_scope_save(environ, root, {
        "slug": "desktop", "name": "Desktop", "objective": "Deliver", "technologies": ["electron"],
    })["data"]["id"]
    team_id = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id, "slug": "core", "name": "Core",
        "stages": [{"name": "design", "position": 1, "output": "spec"}, {"name": "build", "position": 2, "output": "app"}],
    })["data"]["id"]
    role_id = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "author", "name": "Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Spec", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    t_design = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "design", "role_id": role_id, "objective": "Design",
        "input": "Req", "output_schema": "Spec", "acceptance_criteria": ["Clear"],
        "stage_ref": {"team_id": team_id, "position": 1}, "kind": "work", "skills": ["okf-capture"],
    })["data"]["id"]
    t_build = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id, "slug": "build", "role_id": role_id, "objective": "Build",
        "input": "Spec", "output_schema": "App", "acceptance_criteria": ["Runs"],
        "stage_ref": {"team_id": team_id, "position": 2}, "kind": "work", "skills": ["okf-capture"],
    })["data"]["id"]
    wf = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id, "slug": "delivery", "name": "Delivery", "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": t_design, "depends_on": []},
            {"key": "build", "task_id": t_build, "depends_on": ["design"]},
        ],
    })["data"]
    wf_full = operations.workforce_workflow_get(environ, root, wf["id"])["data"]
    operations.workforce_workflow_approve(environ, root, wf["id"], wf_full["hash"])

    guide = ws_dir / "docs" / "guide.md"
    guide.parent.mkdir(parents=True, exist_ok=True)
    guide.write_text("# Guide\nFollow conventions.\n", encoding="utf-8")

    emp_id = operations.workforce_employee_save(environ, root, {
        "scope_id": scope_id, "slug": "grace", "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "Deliver", "backstory": "Experienced.",
        "skills": ["okf-capture", "emp-skill"], "knowledge_paths": ["docs/guide.md"],
    })["data"]["id"]

    plan = operations.workforce_project_plan(environ, root, {
        "scope_id": scope_id, "workflow_id": wf["id"], "name": "Alpha",
    })["data"]
    started = operations.workforce_project_start(environ, plan["plan_id"])["data"]
    return {
        "scope_id": scope_id,
        "team_id": team_id,
        "role_id": role_id,
        "emp_id": emp_id,
        "project_id": started["project_id"],
        "task_design": started["tasks"][0]["task_id"],
        "task_build": started["tasks"][1]["task_id"],
        "t_design_tmpl": t_design,
    }


# -- 2.1 Migration and empty read models -----------------------------------------------------------------------

def test_migration_0023_and_empty_queries(ws, tmp_path):
    environ, root = ws
    migrations_dir = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    old_steps = tmp_path / "old-migrations"
    old_steps.mkdir()
    for file in sorted(migrations_dir.glob("*.sql")):
        if int(file.name[:4]) <= 22:
            shutil.copy(file, old_steps / file.name)
    db_path = tmp_path / "legacy.sqlite3"
    old = open_index(db_path, migrations=old_steps)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 22
    old.close()
    upgraded = open_index(db_path)
    assert upgraded.execute("PRAGMA user_version").fetchone()[0] >= 23
    assert "workforce_runs" in {r[0] for r in upgraded.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    upgraded.close()

    assert operations.workforce_run_list(environ, root)["data"]["runs"] == []


# -- 2.2 Domain brief assembly, UTF-8 boundary, and caps --------------------------------------------------------

def test_brief_domain_caps_utf8_boundary_and_earlier_limit():
    # UTF-8 multibyte character boundary cut
    emoji_text = "😀" * 10  # 40 bytes
    kept, kept_bytes, orig = cut_utf8(emoji_text, 7)
    assert orig == 40 and kept_bytes == 4 and kept == "😀"

    # Per-source cap, earlier-output 12-task limit, and total cap
    entries = [{"kind": "employee", "source": "e1", "text": "x" * (PER_SOURCE_CAP + 500), "reason": None}]
    for i in range(EARLIER_MAX_TASKS + 2):
        entries.append({"kind": "earlier_output", "source": f"t{i}", "text": "y" * 200, "reason": None})
    for i in range(6):
        entries.append({"kind": "knowledge", "source": f"k{i}", "text": "z" * PER_SOURCE_CAP, "reason": None})

    res = assemble_brief(entries)
    assert res["bytes"] <= TOTAL_CAP
    reasons = {(c["kind"], c["source"]): c["reason"] for c in res["cut"]}
    assert reasons[("employee", "e1")] == "per_source_cap"
    assert reasons[("earlier_output", f"t{EARLIER_MAX_TASKS}")] == "source_limit"
    assert any(c["reason"] == "total_cap" for c in res["cut"])


# -- 2.3 & 2.4 Source loading, OpenSpec read-only, deterministic hash -------------------------------------------

def test_brief_assembly_sources_missing_and_openspec_readonly(ws, tmp_path):
    environ, root = ws
    ws_dir = tmp_path / "ws"
    ids = _seed_started_project(environ, root, ws_dir)

    # Create an OpenSpec change in ws_dir (proposal + specs, no design.md)
    change_dir = ws_dir / "openspec" / "changes" / "demo-change"
    (change_dir / "specs" / "cap").mkdir(parents=True)
    proposal_bytes = b"# Proposal\nDemo\n"
    (change_dir / "proposal.md").write_bytes(proposal_bytes)
    (change_dir / "tasks.md").write_bytes(b"- [ ] 1.1 Do it\n")
    (change_dir / "specs" / "cap" / "spec.md").write_bytes(b"## ADDED Requirements\n")

    b1 = operations.workforce_task_brief(environ, root, ids["task_build"], "demo-change")["data"]
    b2 = operations.workforce_task_brief(environ, root, ids["task_build"], "demo-change")["data"]
    assert b1["text"] == b2["text"] and b1["hash"] == b2["hash"]
    assert [s["kind"] for s in b1["sources"]] == [
        "employee", "task_template", "skill", "skill", "knowledge", "openspec", "openspec", "openspec"
    ]
    assert {m["source"]: m["reason"] for m in b1["missing"]} == {
        "demo-change/design.md": "not_found",
        ids["task_design"]: "no_submitted_run",
    }
    # OpenSpec files byte-identical and no run created
    assert (change_dir / "proposal.md").read_bytes() == proposal_bytes
    assert operations.workforce_run_list(environ, root)["data"]["runs"] == []

    # Missing or unsafe openspec_change rejected
    assert code_of(lambda: operations.workforce_task_brief(environ, root, ids["task_design"], "no-such-change")) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_task_brief(environ, root, ids["task_design"], "../escape")) == INVALID_INPUT


# -- 2.5 & 2.6 Run lifecycle, dependency gate, submit, cancel, untrusted output ---------------------------------

def test_run_lifecycle_dependency_gate_submit_cancel_and_work_record(ws, tmp_path):
    environ, root = ws
    ws_dir = tmp_path / "ws"
    ids = _seed_started_project(environ, root, ws_dir)

    # Empty work record
    work0 = operations.workforce_task_work(environ, root, ids["task_design"])["data"]
    assert work0["run_count"] == 0 and work0["latest_outcome"] is None

    # Unfinished dependency blocks build start
    assert ids["task_design"] in message_of(lambda: operations.workforce_run_start(environ, root, ids["task_build"], "claude"))

    # Start design run
    r1 = operations.workforce_run_start(environ, root, ids["task_design"], "claude")["data"]
    assert r1["state"] == "running"
    assert operations.workforce_task_get(environ, root, ids["task_design"])["data"]["status"] == "in_progress"

    # Second running run on same task refused
    assert r1["run_id"] in message_of(lambda: operations.workforce_run_start(environ, root, ids["task_design"], "claude"))

    # Cancel returns task to pending, then cannot cancel again (RUN_CLOSED)
    cancelled = operations.workforce_run_cancel(environ, root, r1["run_id"])["data"]
    assert cancelled["state"] == "cancelled"
    assert operations.workforce_task_get(environ, root, ids["task_design"])["data"]["status"] == "pending"
    assert code_of(lambda: operations.workforce_run_cancel(environ, root, r1["run_id"])) == RUN_CLOSED

    # Retry: start again, submit with unknown (null) elapsed/tokens -> blocked on failed, then retry and complete with 0
    r2 = operations.workforce_run_start(environ, root, ids["task_design"], "codex")["data"]
    sub_fail = operations.workforce_run_submit(environ, r2["run_id"], {
        "outcome": "failed", "output": "Need clarification", "evidence": [],
    })["data"]
    assert sub_fail["elapsed_ms"] is None and sub_fail["tokens"] is None
    assert operations.workforce_task_get(environ, root, ids["task_design"])["data"]["status"] == "blocked"
    assert code_of(lambda: operations.workforce_run_submit(environ, r2["run_id"], {
        "outcome": "completed", "output": "x", "evidence": [],
    })) == RUN_CLOSED

    r3 = operations.workforce_run_start(environ, root, ids["task_design"], "codex")["data"]
    sub_ok = operations.workforce_run_submit(environ, r3["run_id"], {
        "outcome": "completed", "output": "Design spec ready.",
        "evidence": [{"kind": "doc", "location": "specs/x.md", "summary": "authored"}],
        "elapsed_ms": 0, "tokens": 0,
    })["data"]
    assert sub_ok["elapsed_ms"] == 0 and sub_ok["tokens"] == 0
    assert sub_ok["output_source"] == "agent" and sub_ok["output_trusted"] is False
    assert operations.workforce_task_get(environ, root, ids["task_design"])["data"]["status"] == "done"

    # Completed task cannot be restarted
    assert code_of(lambda: operations.workforce_run_start(environ, root, ids["task_design"], "codex")) == INVALID_INPUT

    # Now build task can be briefed (sees design's earlier output) and started
    build_brief = operations.workforce_task_brief(environ, root, ids["task_build"])["data"]
    assert "Design spec ready." in build_brief["text"]

    # Work record joins task, project, employee, latest_outcome, and runs
    work = operations.workforce_task_work(environ, root, ids["task_design"])["data"]
    assert work["run_count"] == 3 and work["latest_outcome"] == "completed"
    assert operations.workforce_run_get(environ, root, r3["run_id"])["data"]["output"] == "Design spec ready."


def test_retired_assignee_and_cli_round_trip(ws, tmp_path):
    environ, root = ws
    ws_dir = tmp_path / "ws"
    ids = _seed_started_project(environ, root, ws_dir)

    # CLI brief, start, submit, work
    old_stdin = sys.stdin
    try:
        out = io.StringIO()
        assert main(["workforce", "task", "brief", "--root", root, "--id", ids["task_design"]], environ=environ, out=out) == OK
        assert json.loads(out.getvalue())["data"]["task_id"] == ids["task_design"]

        out = io.StringIO()
        assert main(["workforce", "run", "start", "--root", root, "--id", ids["task_design"], "--harness", "claude"], environ=environ, out=out) == OK
        run_id = json.loads(out.getvalue())["data"]["run_id"]

        sys.stdin = io.StringIO(json.dumps({"outcome": "completed", "output": "Done via CLI", "evidence": [], "elapsed_ms": 120, "tokens": 50}))
        out = io.StringIO()
        assert main(["workforce", "run", "submit", "--run", run_id, "--file", "-"], environ=environ, out=out) == OK

        out = io.StringIO()
        assert main(["workforce", "task", "work", "--root", root, "--id", ids["task_design"]], environ=environ, out=out) == OK
        assert json.loads(out.getvalue())["data"]["latest_outcome"] == "completed"
    finally:
        sys.stdin = old_stdin

    # Retiring assignee blocks starting build task
    operations.workforce_employee_retire(environ, root, ids["emp_id"])
    assert ids["emp_id"] in message_of(lambda: operations.workforce_run_start(environ, root, ids["task_build"], "claude"))
