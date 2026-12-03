"""The AdharaSutra actions return exactly what the matching `vyasa query` command prints."""

import asyncio
import gc
import io
import json
import subprocess
import sys
from pathlib import Path

import pytest
from nikhi.adhara_sutra import ApplicationTestClient

from test_local_index import make_run, repo, store
from test_workspace_desktop_cli import setup as workspace_setup
from vyasa.adapters.cli.main import main
from vyasa.adapters.runtime.app import create_app
from vyasa.adapters.sqlite.database import open_index
from vyasa.domain.profile import profile_guide

SRC = str(Path(__file__).resolve().parents[1] / "src")


def cli(args, home):
    out = io.StringIO()
    code = main(args, {"VYASA_HOME": str(home)}, out, io.StringIO())
    return code, json.loads(out.getvalue())


def call(action, home, payload=None):
    async def go():
        async with ApplicationTestClient(create_app({"VYASA_HOME": str(home)})) as client:
            return await client.dispatch(action, payload)

    try:
        return asyncio.run(go())
    finally:
        gc.collect()  # application names must be unique among live objects


@pytest.mark.parametrize("action,args", [
    ("backend.version", ["query", "version"]),
    ("backend.capabilities", ["query", "capabilities"]),
    ("technology.list", ["query", "technologies"]),
])
def test_index_free_actions_match_the_cli(tmp_path, action, args):
    code, expected = cli(args, tmp_path)
    response = call(action, tmp_path)
    assert code == 0 and response["success"] and response["data"] == expected
    assert not (tmp_path / "index.sqlite3").exists()


def test_index_status_matches_the_cli(tmp_path):
    open_index(tmp_path / "index.sqlite3").close()
    _, expected = cli(["query", "status"], tmp_path)
    response = call("index.status", tmp_path)
    assert response["success"]
    for result in (response["data"], expected):
        result["meta"].pop("generated_at")  # the only value that differs between two calls
    assert response["data"] == expected


def test_missing_index_keeps_the_vyasa_error_code(tmp_path):
    response = call("index.status", tmp_path)
    assert not response["success"] and response["error"]["code"] == "INDEX_UNAVAILABLE"
    assert not (tmp_path / "index.sqlite3").exists()


def test_workspace_list_without_configuration_is_a_structured_error(tmp_path):
    response = call("workspace.list", tmp_path)
    assert not response["success"] and response["error"]["code"] == "INDEX_UNAVAILABLE"


def test_actions_reject_unexpected_input(tmp_path):
    response = call("backend.version", tmp_path, {"x": 1})
    assert not response["success"] and response["error"]["code"] == "ACTION_VALIDATION_FAILED"


def test_system_help_lists_the_actions(tmp_path):
    names = {a["name"] for a in call("system.help", tmp_path)["data"]["actions"]}
    assert {"backend.version", "backend.capabilities", "technology.list", "workspace.list", "index.status"} <= names


def test_persistent_session_serves_hello_then_requests(tmp_path):
    lines = [
        {"kind": "request", "protocol_version": "1.0", "request_id": "1", "action": "system.hello", "payload": {}},
        {"kind": "request", "protocol_version": "1.0", "request_id": "2", "action": "backend.version", "payload": {}},
    ]
    result = subprocess.run(
        [sys.executable, "-m", "vyasa", "serve", "--persistent"], input="\n".join(map(json.dumps, lines)) + "\n",
        capture_output=True, text=True, timeout=60, env={"PYTHONPATH": SRC, "VYASA_HOME": str(tmp_path), "SYSTEMROOT": "C:\\Windows"},
    )
    replies = [json.loads(line) for line in result.stdout.splitlines()]
    assert result.returncode == 0
    assert replies[0]["data"]["name"] == "vyasa" and replies[0]["data"]["protocol_version"] == "1.0"
    assert replies[1]["data"]["data"]["version"]


def stripped(result):
    """Drop the one value that differs between two calls."""
    result = json.loads(json.dumps(result))
    result.get("meta", {}).pop("generated_at", None)
    result.get("data", {}).get("source", {}).pop("generated_at", None)
    return result


@pytest.fixture
def indexed(tmp_path):
    conn = open_index(tmp_path / "index.sqlite3")
    store(conn, make_run([repo("example"), repo("other")]))
    conn.close()
    code, found = cli(["query", "search", "--query", "example"], tmp_path)
    assert code == 0
    return tmp_path, found["data"]["projects"][0]["project_id"]


def test_search_matches_the_cli(indexed):
    home, _ = indexed
    _, expected = cli(["query", "search", "--query", "example", "--limit", "5", "--sort", "name"], home)
    response = call("project.search", home, {"query": "example", "limit": 5, "sort": "name"})
    assert response["success"] and stripped(response["data"]) == stripped(expected)


def test_search_without_filters_lists_every_project(indexed):
    home, _ = indexed
    _, expected = cli(["query", "search"], home)
    response = call("project.search", home, {})
    assert stripped(response["data"]) == stripped(expected)
    assert len(response["data"]["data"]["projects"]) == 2


@pytest.mark.parametrize("action,operation", [
    ("project.get", "project"), ("project.dependencies", "dependencies"),
    ("project.context", "context"), ("project.report", "report"),
])
def test_project_actions_match_the_cli(indexed, action, operation):
    home, project_id = indexed
    _, expected = cli(["query", operation, project_id], home)
    response = call(action, home, {"project_id": project_id})
    assert response["success"] and stripped(response["data"]) == stripped(expected)


def test_related_projects_returns_declared_relationships_only(indexed):
    home, project_id = indexed
    response = call("project.related", home, {"project_id": project_id, "limit": 5})
    assert response["success"] and response["data"]["data"]["relationships"] == []


def test_unknown_project_keeps_its_code(indexed):
    home, _ = indexed
    for action in ("project.get", "project.dependencies", "project.context", "project.report", "project.related"):
        response = call(action, home, {"project_id": "absent"})
        assert not response["success"] and response["error"]["code"] == "PROJECT_NOT_FOUND", action


def test_project_actions_validate_their_input(indexed):
    home, project_id = indexed
    assert call("project.get", home, {})["error"]["code"] == "ACTION_VALIDATION_FAILED"
    assert call("project.search", home, {"path": "x"})["error"]["code"] == "ACTION_VALIDATION_FAILED"
    assert call("project.get", home, {"project_id": project_id, "extra": 1})["error"]["code"] == "ACTION_VALIDATION_FAILED"
    assert call("project.search", home, {"limit": 0})["error"]["code"] == "INVALID_INPUT"


def test_search_with_an_unconfigured_workspace_is_rejected(indexed):
    home, _ = indexed
    response = call("project.search", home, {"workspace": "/nowhere"})
    assert not response["success"] and response["error"]["code"] == "INDEX_UNAVAILABLE"


def test_guide_and_template_need_no_index(tmp_path):
    guide = call("profile.guide", tmp_path)
    assert guide["success"] and guide["data"]["data"] == profile_guide()
    template = call("report.template", tmp_path)
    assert template["success"] and template["data"]["data"]["limits"]["source"] == "default"
    assert not (tmp_path / "index.sqlite3").exists()


def test_set_activity_matches_the_cli_and_persists(indexed):
    home, project_id = indexed
    response = call("project.set_activity", home, {"project_id": project_id, "activity": "inactive"})
    assert response["success"] and response["data"]["data"] == {"project_id": project_id, "activity": "inactive"}
    _, found = cli(["query", "project", project_id], home)
    assert found["data"]["activity"] == "inactive"
    code, expected = cli(["project", "set-activity", "--project", project_id, "--activity", "active"], home)
    again = call("project.set_activity", home, {"project_id": project_id, "activity": "active"})
    assert code == 0 and again["data"] == expected


def test_set_activity_rejects_bad_input(indexed):
    home, project_id = indexed
    assert call("project.set_activity", home, {"project_id": project_id, "activity": "maybe"})["error"]["code"] == "INVALID_INPUT"
    assert call("project.set_activity", home, {"project_id": "absent", "activity": "active"})["error"]["code"] == "INVALID_INPUT"
    assert call("project.set_activity", home, {"project_id": project_id})["error"]["code"] == "ACTION_VALIDATION_FAILED"


def test_workspace_set_name_matches_the_cli(tmp_path):
    home, roots = workspace_setup(tmp_path)
    response = call("workspace.set_name", home, {"root": str(roots[0]), "name": "Alpha"})
    assert response["success"] and response["data"]["data"]["name"] == "Alpha"
    _, listed = cli(["query", "workspaces"], home)
    assert listed["data"]["workspaces"][0]["name"] == "Alpha"
    assert not call("workspace.set_name", home, {"root": str(tmp_path / "elsewhere"), "name": "x"})["success"]


def test_workspace_add_registers_a_root_and_rejects_a_missing_one(tmp_path):
    home, roots = workspace_setup(tmp_path)
    new = tmp_path / "three"
    new.mkdir()
    response = call("workspace.add", home, {"root": str(new)})
    assert response["success"] and response["data"]["data"]["root"]
    _, listed = cli(["query", "workspaces"], home)
    assert len(listed["data"]["workspaces"]) == 3
    assert not call("workspace.add", home, {"root": str(tmp_path / "does-not-exist")})["success"]


def test_workspace_remove_drops_a_root_and_rejects_an_unknown_one(tmp_path):
    home, roots = workspace_setup(tmp_path)
    assert call("workspace.remove", home, {"root": str(roots[0])})["success"]
    _, listed = cli(["query", "workspaces"], home)
    assert len(listed["data"]["workspaces"]) == len(roots) - 1
    assert not call("workspace.remove", home, {"root": str(tmp_path / "elsewhere")})["success"]
    assert roots[0].exists()


# --- scan job -------------------------------------------------------------------------------------------------


async def _run_job(home, payload, cancel=False):
    async with ApplicationTestClient(create_app({"VYASA_HOME": str(home)})) as client:
        response = await client.dispatch("scan.run", payload)
        if not response["success"]:
            return response, None
        job_id = response["data"]["data"]["job_id"]
        if cancel:
            await client.dispatch("system.cancel", {"job_id": job_id})
        for _ in range(600):
            status = (await client.dispatch("system.jobs.get", {"job_id": job_id}))["data"]["status"]
            if status["state"] in ("succeeded", "failed", "cancelled", "interrupted"):
                return response, status
            await asyncio.sleep(0.05)
    raise AssertionError("the scan job did not finish")


def run_job(home, payload, cancel=False):
    try:
        return asyncio.run(_run_job(home, payload, cancel))
    finally:
        gc.collect()


def test_scan_job_indexes_every_root(tmp_path):
    home, roots = workspace_setup(tmp_path)
    _, status = run_job(home, {})
    assert status["state"] == "succeeded"
    result = status["result"]
    assert result["status"] == "completed" and result["roots_done"] == result["roots_total"] == 2
    _, found = cli(["query", "search"], home)
    assert sorted(p["display_name"] for p in found["data"]["projects"]) == ["alpha", "beta"]


def test_scan_job_can_scan_one_workspace(tmp_path):
    home, roots = workspace_setup(tmp_path)
    _, status = run_job(home, {"workspace": str(roots[1])})
    assert status["state"] == "succeeded" and status["result"]["roots_total"] == 1
    _, found = cli(["query", "search"], home)
    assert [p["display_name"] for p in found["data"]["projects"]] == ["beta"]


def test_scan_job_can_scan_one_project(tmp_path):
    home, roots = workspace_setup(tmp_path)
    run_job(home, {})
    _, found = cli(["query", "search", "--query", "alpha"], home)
    project_id = found["data"]["projects"][0]["project_id"]
    _, status = run_job(home, {"project_id": project_id})
    assert status["state"] == "succeeded" and status["result"]["scope"] == "project"


def test_scan_submission_fails_fast(tmp_path):
    response, _ = run_job(tmp_path, {})  # no configuration
    assert not response["success"] and response["error"]["code"] == "INDEX_UNAVAILABLE"
    (tmp_path / "w").mkdir()
    home, roots = workspace_setup(tmp_path / "w")
    for payload, code in (({"workspace": "/nowhere"}, "INVALID_INPUT"), ({"workspace": "a", "project_id": "b"}, "INVALID_INPUT"),
                          ({"path": "x"}, "ACTION_VALIDATION_FAILED")):
        response, _ = run_job(home, payload)
        assert not response["success"] and response["error"]["code"] == code


def test_scan_stopped_after_a_root_keeps_that_root_and_claims_nothing_more(tmp_path):
    from threading import Event
    from vyasa.adapters.runtime.scan_job import run_scan

    home, roots = workspace_setup(tmp_path)
    stop = Event()
    result = run_scan({"VYASA_HOME": str(home)}, {}, stop, lambda *_: stop.set())  # stop as soon as one root is done
    assert result["status"] == "partial" and result["roots_done"] == 1 and result["roots_total"] == 2
    _, found = cli(["query", "search"], home)
    assert [p["display_name"] for p in found["data"]["projects"]] == ["alpha"]


def test_scan_stopped_before_it_starts_stores_no_root(tmp_path):
    from threading import Event
    from vyasa.adapters.runtime.scan_job import run_scan

    home, _ = workspace_setup(tmp_path)
    stop = Event()
    stop.set()
    result = run_scan({"VYASA_HOME": str(home)}, {}, stop, lambda *_: None)
    assert result["status"] == "partial" and result["roots_done"] == 0 and result["roots"] == []


def test_cancelled_scan_ends_cancelled_and_leaves_no_half_written_index(tmp_path):
    home, _ = workspace_setup(tmp_path)
    _, status = run_job(home, {}, cancel=True)
    assert status["state"] in ("cancelled", "succeeded")  # a fast scan may finish before the cancel lands
    code, result = cli(["query", "status"], home)
    assert (code == 0) if (home / "index.sqlite3").exists() else result["error"]["code"] == "INDEX_UNAVAILABLE"


def test_persistent_session_streams_scan_progress(tmp_path):
    home, _ = workspace_setup(tmp_path)
    lines = [{"kind": "request", "protocol_version": "1.0", "request_id": "1", "action": "system.hello", "payload": {}},
             {"kind": "request", "protocol_version": "1.0", "request_id": "2", "action": "scan.run", "payload": {}}]
    import os
    env = dict(os.environ, PYTHONPATH=SRC, VYASA_HOME=str(home))
    proc = subprocess.Popen([sys.executable, "-m", "vyasa", "serve", "--persistent"], stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, text=True, env=env)
    proc.stdin.write("\n".join(map(json.dumps, lines)) + "\n")
    proc.stdin.flush()
    events = []
    for raw in proc.stdout:
        message = json.loads(raw)
        if message["kind"] == "event":
            events.append(message)
            if message["data"]["roots_done"] == message["data"]["roots_total"]:
                break
    proc.stdin.close()
    proc.wait(timeout=60)
    assert [e["event"] for e in events] == ["scan.progress"] * 2
    assert all(e["job_id"] for e in events)


def test_project_checkouts_returns_id_state_and_path(indexed):
    home, project_id = indexed
    response = call("project.checkouts", home, {"project_id": project_id})
    assert response["success"]
    data = response["data"]["data"]
    assert data["project_id"] == project_id and data["checkouts"]
    for checkout in data["checkouts"]:
        assert set(checkout) == {"checkout_id", "state", "path"} and checkout["path"] and checkout["state"]
    assert [c["checkout_id"] for c in data["checkouts"]] == sorted(c["checkout_id"] for c in data["checkouts"])


def test_project_checkouts_errors(indexed):
    home, _ = indexed
    assert call("project.checkouts", home, {"project_id": "absent"})["error"]["code"] == "PROJECT_NOT_FOUND"
    assert call("project.checkouts", home, {})["error"]["code"] == "ACTION_VALIDATION_FAILED"
    assert call("project.checkouts", home, {"project_id": ""})["error"]["code"] == "INVALID_INPUT"


def test_only_project_checkouts_returns_a_path(indexed):
    home, project_id = indexed
    path = call("project.checkouts", home, {"project_id": project_id})["data"]["data"]["checkouts"][0]["path"]
    for action in ("project.get", "project.search", "project.context", "project.report", "project.dependencies", "project.related"):
        response = call(action, home, {} if action == "project.search" else {"project_id": project_id})
        assert response["success"] and path not in json.dumps(response["data"]), action


def test_project_checkouts_leaves_the_index_unchanged(indexed):
    home, project_id = indexed
    before = (home / "index.sqlite3").read_bytes()
    call("project.checkouts", home, {"project_id": project_id})
    assert (home / "index.sqlite3").read_bytes() == before


def test_search_accepts_the_code_and_documentation_filters(indexed):
    home, _ = indexed
    for field in ("has_code", "has_documentation"):
        assert call("project.search", home, {field: True})["success"]
        assert call("project.search", home, {field: False})["success"]
        assert call("project.search", home, {field: "yes"})["error"]["code"] == "INVALID_INPUT"
