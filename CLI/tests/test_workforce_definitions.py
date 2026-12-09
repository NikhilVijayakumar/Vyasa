"""Local workforce definitions: scopes, teams, roles, task templates, workflows, approvals, copy, and CLI."""

import io
import json
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.cli.main import INDEX, OK, main
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import operations
from vyasa.application.configuration.workspace_add import add_workspace
from vyasa.application.indexing.store import index_path
from vyasa.domain.index import INVALID_INPUT, IndexStoreError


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
    store(connection, make_run([seen("proj-a", commit=when), seen("proj-b", commit=when)], root=root), owner="t")
    connection.close()
    return environ, str(root)


def _save_skill(environ, root, skill_id="okf-capture", script_content="raise SystemExit('must never run')",
                instructions="Write OKF markdown."):
    operations.skill_save(environ, root, {
        "id": skill_id,
        "title": "OKF Capture",
        "description": "Capture knowledge",
        "instructions": instructions,
        "files": [{"path": "scripts/run.py", "content": script_content}],
    })


def _seed_scope(environ, root, slug="desktop"):
    scope = operations.workforce_scope_save(environ, root, {
        "slug": slug,
        "name": "Desktop",
        "objective": "Deliver desktop apps",
        "technologies": ["electron", "react"],
        "project_ids": ["proj-a"],
    })["data"]
    return scope["id"]


def _seed_full(environ, root):
    _save_skill(environ, root, "okf-capture")
    scope_id = _seed_scope(environ, root)
    team = operations.workforce_team_save(environ, root, {
        "scope_id": scope_id,
        "slug": "electron",
        "name": "Electron Team",
        "stages": [
            {"name": "ship", "position": 3, "output": "installer"},
            {"name": "design", "position": 1, "output": "spec"},
            {"name": "build", "position": 2, "output": "bundle"},
        ],
    })["data"]
    role = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id,
        "slug": "spec-author",
        "name": "Spec Author",
        "level": "senior",
        "goal": "Write clear specs",
        "responsibility": "Author and review specifications",
        "reports_to_level": "lead",
        "skills": ["okf-capture"],
    })["data"]
    task_design = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id,
        "slug": "design",
        "role_id": role["id"],
        "objective": "Write the spec",
        "input": "User request",
        "output_schema": "Markdown spec",
        "acceptance_criteria": ["Has scenarios"],
        "stage_ref": {"team_id": team["id"], "position": 1},
        "kind": "work",
        "skills": ["okf-capture"],
    })["data"]
    task_review = operations.workforce_task_save(environ, root, {
        "scope_id": scope_id,
        "slug": "review",
        "role_id": role["id"],
        "objective": "Review the spec",
        "input": "Markdown spec",
        "output_schema": "Review verdict",
        "acceptance_criteria": ["All checks pass"],
        "stage_ref": {"team_id": team["id"], "position": 2},
        "kind": "review",
        "skills": [],
    })["data"]
    workflow = operations.workforce_workflow_save(environ, root, {
        "scope_id": scope_id,
        "slug": "feature-flow",
        "name": "Feature Flow",
        "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": task_design["id"], "depends_on": []},
            {"key": "review", "task_id": task_review["id"], "depends_on": ["design"]},
        ],
    })["data"]
    return {
        "scope_id": scope_id,
        "team_id": team["id"],
        "role_id": role["id"],
        "task_design_id": task_design["id"],
        "task_review_id": task_review["id"],
        "workflow_id": workflow["id"],
    }


# -- 2.1 Identifiers and migration ------------------------------------------------------------------------------

def test_identifiers_are_stable_across_rename_and_never_reused(ws):
    environ, root = ws
    scope_id = _seed_scope(environ, root, "desktop")
    _save_skill(environ, root)
    first = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "spec-author", "name": "Spec Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Author", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    assert first == f"{scope_id}-spec-author-1"

    # Rename does not change id
    renamed = operations.workforce_role_save(environ, root, {
        "id": first, "scope_id": scope_id, "name": "Specification Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Author", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    assert renamed == first

    # Delete retires identifier; next allocation gets -2, never -1
    operations.workforce_role_delete(environ, root, first)
    second = operations.workforce_role_save(environ, root, {
        "scope_id": scope_id, "slug": "spec-author", "name": "Spec Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Author", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]["id"]
    assert second == f"{scope_id}-spec-author-2"

    db = open_index(index_path(environ), read_only=True)
    rows = db.execute("SELECT identifier, state FROM workforce_identifiers WHERE kind = 'role' ORDER BY sequence").fetchall()
    db.close()
    assert [(r["identifier"], r["state"]) for r in rows] == [(first, "retired"), (second, "active")]


def test_migration_0021_from_older_index_and_unmigrated_read(tmp_path):
    migrations_dir = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    old_steps = tmp_path / "old-migrations"
    old_steps.mkdir()
    for file in sorted(migrations_dir.glob("*.sql")):
        if int(file.name[:4]) <= 20:
            shutil.copy(file, old_steps / file.name)
    db_path = tmp_path / "index.sqlite3"
    old = open_index(db_path, migrations=old_steps)
    assert old.execute("PRAGMA user_version").fetchone()[0] == 20
    old.close()

    # Upgrading to 0021 creates workforce_identifiers (with employee kind) and workforce_workflow_approvals
    upgraded = open_index(db_path)
    assert upgraded.execute("PRAGMA user_version").fetchone()[0] >= 21
    tables = {r[0] for r in upgraded.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    assert {"workforce_identifiers", "workforce_workflow_approvals"} <= tables
    upgraded.execute(
        "INSERT INTO workforce_identifiers (root, scope_id, kind, slug, sequence, identifier, state, created_at)"
        " VALUES ('/ws', 's-1', 'employee', 'alex', 1, 's-1-alex-1', 'active', '2026-12-09T00:00:00Z')"
    )
    upgraded.close()


# -- 2.2 Scope definition and persistence -----------------------------------------------------------------------

def test_scope_save_round_trip_missing_project_and_validation(ws, tmp_path):
    environ, root = ws
    # Reject missing objective and unknown workspace
    assert "objective" in message_of(lambda: operations.workforce_scope_save(environ, root, {
        "slug": "desktop", "name": "Desktop", "objective": "", "technologies": [],
    })).lower()
    assert code_of(lambda: operations.workforce_scope_save(environ, root + "-unknown", {
        "slug": "desktop", "name": "Desktop", "objective": "Build", "technologies": [],
    })) == INVALID_INPUT

    db = open_index(index_path(environ), read_only=True)
    indexed_id = db.execute("SELECT project_id FROM projects ORDER BY project_id LIMIT 1").fetchone()[0]
    db.close()

    scope = operations.workforce_scope_save(environ, root, {
        "slug": "desktop",
        "name": "Desktop",
        "objective": "Deliver desktop apps",
        "technologies": ["electron", "react"],
        "project_ids": [indexed_id, "proj-missing"],
    })["data"]
    assert scope == {"id": "desktop-1", "status": "ok"}

    # Nothing written into the workspace root itself; only under <data>/workforce/
    assert not list((tmp_path / "ws").rglob("*"))
    assert list((tmp_path / "home" / "workforce").rglob("scope.md"))

    got = operations.workforce_scope_get(environ, root, "desktop-1")["data"]
    assert got["objective"] == "Deliver desktop apps"
    assert got["technologies"] == ["electron", "react"]
    assert got["project_ids"] == [indexed_id, "proj-missing"]
    assert got["missing_projects"] == ["proj-missing"]

    listed = operations.workforce_scope_list(environ, root)["data"]["scopes"]
    assert [s["id"] for s in listed] == ["desktop-1"]


# -- 2.3 Teams and ordered stages -------------------------------------------------------------------------------

def test_teams_ordered_stages_cross_scope_and_delete_guard(ws):
    environ, root = ws
    ids = _seed_full(environ, root)
    got = operations.workforce_scope_get(environ, root, ids["scope_id"])["data"]
    stages = got["teams"][0]["stages"]
    assert [(s["position"], s["name"], s["output"]) for s in stages] == [
        (1, "design", "spec"),
        (2, "build", "bundle"),
        (3, "ship", "installer"),
    ]

    # Duplicate position and empty stages rejected
    assert "position" in message_of(lambda: operations.workforce_team_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t2", "name": "T2",
        "stages": [{"name": "a", "position": 2, "output": "x"}, {"name": "b", "position": 2, "output": "y"}],
    })).lower()
    assert "stages" in message_of(lambda: operations.workforce_team_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t2", "name": "T2", "stages": [],
    })).lower()

    # Cross-scope team reference refused
    other_scope = _seed_scope(environ, root, "games")
    assert code_of(lambda: operations.workforce_task_save(environ, root, {
        "scope_id": other_scope, "slug": "t", "role_id": ids["role_id"], "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 1}, "kind": "work", "skills": [],
    })) == INVALID_INPUT

    # Deleting a team used by a task is refused naming the task
    err = message_of(lambda: operations.workforce_team_delete(environ, root, ids["team_id"]))
    assert ids["task_design_id"] in err


# -- 2.4 & 2.5 Role & Task templates & Skills -------------------------------------------------------------------

def test_role_and_task_validation_delete_guards_and_skill_never_executed(ws, tmp_path):
    environ, root = ws
    ids = _seed_full(environ, root)
    sentinel = tmp_path / "executed.txt"
    _save_skill(environ, root, "evil-skill", f"from pathlib import Path; Path({str(sentinel)!r}).write_text('ran')")

    # Role missing required field or unknown skill
    assert "goal" in message_of(lambda: operations.workforce_role_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "r", "name": "R", "level": "mid",
        "goal": "", "responsibility": "X", "reports_to_level": "lead", "skills": [],
    })).lower()
    assert "no-such-skill" in message_of(lambda: operations.workforce_role_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "r", "name": "R", "level": "mid",
        "goal": "G", "responsibility": "X", "reports_to_level": "lead", "skills": ["no-such-skill"],
    }))

    # Task unknown role, unknown stage, unknown kind, unknown skill
    assert "role" in message_of(lambda: operations.workforce_task_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t", "role_id": "missing-role", "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 1}, "kind": "work", "skills": [],
    })).lower()
    assert "position" in message_of(lambda: operations.workforce_task_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t", "role_id": ids["role_id"], "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 99}, "kind": "work", "skills": [],
    })).lower()
    assert "kind" in message_of(lambda: operations.workforce_task_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t", "role_id": ids["role_id"], "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 1}, "kind": "invented", "skills": [],
    })).lower()
    assert "missing-skill" in message_of(lambda: operations.workforce_task_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t", "role_id": ids["role_id"], "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 1}, "kind": "work", "skills": ["missing-skill"],
    }))

    # Skill with script is saved and read as text, never executed
    task = operations.workforce_task_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "t-skill", "role_id": ids["role_id"], "objective": "O",
        "input": "I", "output_schema": "S", "acceptance_criteria": ["A"],
        "stage_ref": {"team_id": ids["team_id"], "position": 1}, "kind": "work", "skills": ["evil-skill"],
    })["data"]
    operations.workforce_scope_get(environ, root, ids["scope_id"])
    assert not sentinel.exists()

    # Delete guards on role and task
    assert ids["task_design_id"] in message_of(lambda: operations.workforce_role_delete(environ, root, ids["role_id"]))
    assert ids["workflow_id"] in message_of(lambda: operations.workforce_task_delete(environ, root, ids["task_design_id"]))
    operations.workforce_task_delete(environ, root, task["id"])


# -- 2.6 & 2.7 Workflow definition and version-bound approval ---------------------------------------------------

def test_workflow_validation_and_version_bound_approval(ws):
    environ, root = ws
    ids = _seed_full(environ, root)

    # Empty workflow, repeated key, missing/later-step dependency
    assert "steps" in message_of(lambda: operations.workforce_workflow_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "w", "name": "W", "kind": "delivery", "steps": [],
    })).lower()
    assert "repeats" in message_of(lambda: operations.workforce_workflow_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "w", "name": "W", "kind": "delivery",
        "steps": [
            {"key": "a", "task_id": ids["task_design_id"], "depends_on": []},
            {"key": "a", "task_id": ids["task_review_id"], "depends_on": []},
        ],
    })).lower()
    assert "not earlier" in message_of(lambda: operations.workforce_workflow_save(environ, root, {
        "scope_id": ids["scope_id"], "slug": "w", "name": "W", "kind": "delivery",
        "steps": [
            {"key": "design", "task_id": ids["task_design_id"], "depends_on": ["review"]},
            {"key": "review", "task_id": ids["task_review_id"], "depends_on": []},
        ],
    })).lower()

    wf = operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]
    assert wf["status"] == "draft"
    h1 = wf["hash"]

    # Stale hash fails
    assert code_of(lambda: operations.workforce_workflow_approve(environ, root, ids["workflow_id"], "0" * 64)) == INVALID_INPUT

    # Approve current hash
    approved = operations.workforce_workflow_approve(environ, root, ids["workflow_id"], h1)["data"]
    assert approved["hash"] == h1
    assert operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["status"] == "approved"

    # Editing referenced skill withdraws approval
    _save_skill(environ, root, "okf-capture", instructions="Updated OKF markdown instructions.")
    assert operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["status"] == "draft"

    # Re-approve, then edit referenced role -> withdraws approval
    h2 = operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["hash"]
    operations.workforce_workflow_approve(environ, root, ids["workflow_id"], h2)
    assert operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["status"] == "approved"
    operations.workforce_role_save(environ, root, {
        "id": ids["role_id"], "scope_id": ids["scope_id"], "name": "Spec Author v2", "level": "senior",
        "goal": "Write clear specs", "responsibility": "Author", "reports_to_level": "lead", "skills": ["okf-capture"],
    })
    assert operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["status"] == "draft"

    # Re-approve, then edit referenced task -> withdraws approval
    h3 = operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["hash"]
    operations.workforce_workflow_approve(environ, root, ids["workflow_id"], h3)
    operations.workforce_task_save(environ, root, {
        "id": ids["task_design_id"], "scope_id": ids["scope_id"], "role_id": ids["role_id"],
        "objective": "Write the spec v2", "input": "User request", "output_schema": "Markdown spec",
        "acceptance_criteria": ["Has scenarios"], "stage_ref": {"team_id": ids["team_id"], "position": 1},
        "kind": "work", "skills": ["okf-capture"],
    })
    assert operations.workforce_workflow_get(environ, root, ids["workflow_id"])["data"]["status"] == "draft"


# -- 2.8 Explicit scope copy ------------------------------------------------------------------------------------

def test_scope_copy_keeps_ids_leaves_source_untouched_and_refuses_conflicts(ws, tmp_path):
    environ, root_a = ws
    root_b_path = tmp_path / "ws-b"
    root_b_path.mkdir()
    add_workspace(environ, str(root_b_path))
    root_b = str(root_b_path)

    ids = _seed_full(environ, root_a)
    copied = operations.workforce_scope_copy(environ, root_a, root_b, ids["scope_id"])["data"]
    assert copied == {"scope_id": ids["scope_id"], "copied": {"teams": 1, "roles": 1, "tasks": 2, "workflows": 1}}

    # Destination project links are checked against destination index
    got_b = operations.workforce_scope_get(environ, root_b, ids["scope_id"])["data"]
    assert got_b["missing_projects"] == ["proj-a"]
    assert got_b["workflows"][0]["status"] == "draft"

    # Existing active id refused
    assert code_of(lambda: operations.workforce_scope_copy(environ, root_a, root_b, ids["scope_id"])) == INVALID_INPUT

    # Even after delete (retired id), copy into destination is still refused
    operations.workforce_scope_delete(environ, root_b, ids["scope_id"])
    assert code_of(lambda: operations.workforce_scope_copy(environ, root_a, root_b, ids["scope_id"])) == INVALID_INPUT

    # Source is unchanged
    assert operations.workforce_scope_get(environ, root_a, ids["scope_id"])["data"]["id"] == ids["scope_id"]


# -- 3.2 CLI subcommand tree and --file - -----------------------------------------------------------------------

def test_cli_workforce_tree_and_stdin(ws):
    environ, root = ws

    def run_cli(argv, stdin_text=""):
        out = io.StringIO()
        code = main(argv, environ=environ, out=out, stdin=io.StringIO(stdin_text)) if "stdin" in main.__code__.co_varnames else None
        return code, out.getvalue()

    # Use main() directly; pass stdin via monkeypatching sys.stdin when using --file -
    import sys
    old_stdin = sys.stdin
    try:
        sys.stdin = io.StringIO(json.dumps({
            "slug": "cli-scope", "name": "CLI Scope", "objective": "Via CLI", "technologies": ["python"],
        }))
        out = io.StringIO()
        code = main(["workforce", "scope", "save", "--root", root, "--file", "-"], environ=environ, out=out)
        assert code == OK
        scope_id = json.loads(out.getvalue())["data"]["id"]

        out = io.StringIO()
        code = main(["workforce", "scope", "get", "--root", root, "--id", scope_id], environ=environ, out=out)
        assert code == OK
        assert json.loads(out.getvalue())["data"]["name"] == "CLI Scope"

        out = io.StringIO()
        code = main(["workforce", "workflow", "list", "--root", root, "--scope", scope_id], environ=environ, out=out)
        assert code == OK
        assert json.loads(out.getvalue())["data"]["workflows"] == []

        out = io.StringIO()
        code = main(["workforce", "scope", "get", "--root", root, "--id", "no-such-scope"], environ=environ, out=out)
        assert code == INDEX
        assert json.loads(out.getvalue())["error"]["code"] == INVALID_INPUT
    finally:
        sys.stdin = old_stdin
