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
