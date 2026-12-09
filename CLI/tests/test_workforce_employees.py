"""Local AI employees: roles in teams, closed allow-list, reporting cycles, knowledge paths, retirement, CLI."""

import io
import json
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


def _seed_scope_team_role(environ, root, slug="desktop"):
    operations.skill_save(environ, root, {
        "id": "okf-capture",
        "title": "OKF Capture",
        "description": "Capture knowledge",
        "instructions": "Write OKF markdown.",
        "files": [],
    })
    scope = operations.workforce_scope_save(environ, root, {
        "slug": slug, "name": slug.title(), "objective": "Deliver apps", "technologies": ["electron"],
    })["data"]
    team = operations.workforce_team_save(environ, root, {
        "scope_id": scope["id"], "slug": "core", "name": "Core Team",
        "stages": [{"name": "build", "position": 1, "output": "app"}],
    })["data"]
    role = operations.workforce_role_save(environ, root, {
        "scope_id": scope["id"], "slug": "author", "name": "Author", "level": "senior",
        "goal": "Write specs", "responsibility": "Authoring", "reports_to_level": "lead", "skills": ["okf-capture"],
    })["data"]
    return scope["id"], team["id"], role["id"]


def _emp_payload(scope_id, team_id, role_id, slug="ada", name="Ada", **extra):
    base = {
        "scope_id": scope_id,
        "slug": slug,
        "team_id": team_id,
        "role_id": role_id,
        "name": name,
        "goal": "Deliver high-quality specs",
        "backstory": "Experienced specification author.",
        "skills": ["okf-capture"],
        "knowledge_paths": [],
    }
    base.update(extra)
    return base


# -- 2.1 Domain allow-list and credential refusal ---------------------------------------------------------------

def test_employee_refuses_credentials_unknown_and_missing_fields(ws):
    environ, root = ws
    scope_id, team_id, role_id = _seed_scope_team_role(environ, root)

    for bad_field in ("password", "email", "token", "sign_in", "extra_unknown"):
        payload = _emp_payload(scope_id, team_id, role_id, **{bad_field: "secret"})
        err = message_of(lambda p=payload: operations.workforce_employee_save(environ, root, p))
        assert bad_field in err

    for missing in ("name", "goal", "backstory"):
        payload = _emp_payload(scope_id, team_id, role_id, **{missing: ""})
        assert missing in message_of(lambda p=payload: operations.workforce_employee_save(environ, root, p)).lower()


# -- 2.2 Storage, references, rename stability, immutability ----------------------------------------------------

def test_employee_save_round_trip_cross_scope_and_rename_stability(ws, tmp_path):
    environ, root = ws
    scope_id, team_id, role_id = _seed_scope_team_role(environ, root, "desktop")
    other_scope, other_team, other_role = _seed_scope_team_role(environ, root, "games")

    # Unknown and cross-scope team/role refused
    assert code_of(lambda: operations.workforce_employee_save(environ, root, _emp_payload(scope_id, "no-team", role_id))) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, "no-role"))) == INVALID_INPUT
    assert scope_id in message_of(lambda: operations.workforce_employee_save(environ, root, _emp_payload(other_scope, other_team, role_id)))
    assert scope_id in message_of(lambda: operations.workforce_employee_save(environ, root, _emp_payload(other_scope, team_id, other_role)))

    created = operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, role_id, slug="grace", name="Grace"))["data"]
    assert created == {"id": f"{scope_id}-grace-1", "scope_id": scope_id, "status": "active"}

    # Rename keeps id
    updated = operations.workforce_employee_save(environ, root, {
        "id": created["id"], "scope_id": scope_id, "team_id": team_id, "role_id": role_id,
        "name": "Grace Hopper", "goal": "Deliver specs", "backstory": "Updated backstory.", "skills": ["okf-capture"],
    })["data"]
    assert updated["id"] == created["id"]

    got = operations.workforce_employee_get(environ, root, created["id"])["data"]
    assert got["name"] == "Grace Hopper"
    assert "password" not in got and "email" not in got and "token" not in got and "sign_in" not in got

    # Nothing written into workspace root
    assert not list((tmp_path / "ws").rglob("*"))


# -- 2.3 Reporting line and cycles ------------------------------------------------------------------------------

def test_reporting_line_cycles_cross_scope_and_hand_edit(ws, tmp_path):
    environ, root = ws
    scope_id, team_id, role_id = _seed_scope_team_role(environ, root, "desktop")
    other_scope, _, _ = _seed_scope_team_role(environ, root, "games")

    grace = operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, role_id, slug="grace", name="Grace"))["data"]["id"]
    ada = operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, role_id, slug="ada", name="Ada", reports_to=grace))["data"]["id"]
    lin = operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, role_id, slug="lin", name="Lin", reports_to=ada))["data"]["id"]

    # Self-report refused
    assert "itself" in message_of(lambda: operations.workforce_employee_save(environ, root, {
        "id": grace, "scope_id": scope_id, "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "G", "backstory": "B", "reports_to": grace,
    })).lower()

    # Two-node and three-node cycles refused
    assert "cycle" in message_of(lambda: operations.workforce_employee_save(environ, root, {
        "id": grace, "scope_id": scope_id, "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "G", "backstory": "B", "reports_to": ada,
    })).lower()
    assert "cycle" in message_of(lambda: operations.workforce_employee_save(environ, root, {
        "id": grace, "scope_id": scope_id, "team_id": team_id, "role_id": role_id,
        "name": "Grace", "goal": "G", "backstory": "B", "reports_to": lin,
    })).lower()

    # Cross-scope manager refused
    assert code_of(lambda: operations.workforce_employee_save(environ, root, _emp_payload(other_scope, _, _, slug="x", name="X", reports_to=grace))) == INVALID_INPUT

    # Malformed hand-edited file is reported in invalid[] without hiding valid siblings
    emp_dir = next((tmp_path / "home" / "workforce").rglob("employees"))
    (emp_dir / "corrupt-1.md").write_text("---\ntype: \"Employee\"\npassword: \"oops\"\n---\n", encoding="utf-8")
    listed = operations.workforce_employee_list(environ, root, scope_id)["data"]
    assert {e["id"] for e in listed["employees"]} == {grace, ada, lin}
    assert listed["invalid"] == [{"id": "corrupt-1", "kind": "employee", "reason": "unknown or disallowed employee field: password"}]


# -- 2.4 Skills and knowledge references ------------------------------------------------------------------------

def test_skills_and_knowledge_paths_security_and_missing(ws, tmp_path):
    environ, root = ws
    scope_id, team_id, role_id = _seed_scope_team_role(environ, root)

    # Unknown skill refused
    assert "missing-skill" in message_of(lambda: operations.workforce_employee_save(
        environ, root, _emp_payload(scope_id, team_id, role_id, skills=["missing-skill"])
    ))

    # Absolute path and .. escape refused
    assert code_of(lambda: operations.workforce_employee_save(
        environ, root, _emp_payload(scope_id, team_id, role_id, knowledge_paths=["/etc/passwd"])
    )) == INVALID_INPUT
    assert code_of(lambda: operations.workforce_employee_save(
        environ, root, _emp_payload(scope_id, team_id, role_id, knowledge_paths=["../../etc/passwd"])
    )) == INVALID_INPUT

    # Symlink escape refused
    outside = tmp_path / "outside.txt"
    outside.write_text("secret", encoding="utf-8")
    ws_dir = tmp_path / "ws"
    (ws_dir / "escape.md").symlink_to(outside)
    assert code_of(lambda: operations.workforce_employee_save(
        environ, root, _emp_payload(scope_id, team_id, role_id, knowledge_paths=["escape.md"])
    )) == INVALID_INPUT

    # Valid relative path; if it later disappears, reported in missing_knowledge[] without reading content
    doc = ws_dir / "docs" / "guide.md"
    doc.parent.mkdir(parents=True)
    doc.write_text("# Guide\n", encoding="utf-8")
    emp_id = operations.workforce_employee_save(
        environ, root, _emp_payload(scope_id, team_id, role_id, knowledge_paths=["docs/guide.md"])
    )["data"]["id"]
    assert operations.workforce_employee_get(environ, root, emp_id)["data"]["missing_knowledge"] == []

    doc.unlink()
    got = operations.workforce_employee_get(environ, root, emp_id)["data"]
    assert got["knowledge_paths"] == ["docs/guide.md"]
    assert got["missing_knowledge"] == ["docs/guide.md"]


# -- 2.5 Retirement & 3.2 CLI -----------------------------------------------------------------------------------

def test_retirement_preserves_record_blocks_reuse_and_cli_works(ws):
    environ, root = ws
    scope_id, team_id, role_id = _seed_scope_team_role(environ, root)

    old_stdin = sys.stdin
    try:
        sys.stdin = io.StringIO(json.dumps(_emp_payload(scope_id, team_id, role_id, slug="grace", name="Grace")))
        out = io.StringIO()
        assert main(["workforce", "employee", "save", "--root", root, "--file", "-"], environ=environ, out=out) == OK
        grace_id = json.loads(out.getvalue())["data"]["id"]

        out = io.StringIO()
        assert main(["workforce", "employee", "retire", "--root", root, "--id", grace_id], environ=environ, out=out) == OK
        retired = json.loads(out.getvalue())["data"]
        assert retired["status"] == "retired" and retired["retired_at"]

        # Retire twice fails
        out = io.StringIO()
        assert main(["workforce", "employee", "retire", "--root", root, "--id", grace_id], environ=environ, out=out) == INDEX
        assert json.loads(out.getvalue())["error"]["code"] == INVALID_INPUT

        # Retired employee cannot be a manager
        assert "retired" in message_of(lambda: operations.workforce_employee_save(
            environ, root, _emp_payload(scope_id, team_id, role_id, slug="ada", name="Ada", reports_to=grace_id)
        )).lower()

        # Retired record still readable, id not reused on new create
        out = io.StringIO()
        assert main(["workforce", "employee", "get", "--root", root, "--id", grace_id], environ=environ, out=out) == OK
        assert json.loads(out.getvalue())["data"]["status"] == "retired"

        second_id = operations.workforce_employee_save(environ, root, _emp_payload(scope_id, team_id, role_id, slug="grace", name="Grace 2"))["data"]["id"]
        assert second_id == f"{scope_id}-grace-2"

        out = io.StringIO()
        assert main(["workforce", "employee", "list", "--root", root, "--scope", scope_id, "--status", "active"], environ=environ, out=out) == OK
        assert [e["id"] for e in json.loads(out.getvalue())["data"]["employees"]] == [second_id]
    finally:
        sys.stdin = old_stdin
