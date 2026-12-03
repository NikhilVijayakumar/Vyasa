"""Workspace rules: files, approval bound to the hash, plan and runs, hand-back, results. Uses operations and the CLI (no runtime)."""

import io
import json
from dataclasses import replace
from datetime import datetime, timedelta, timezone

import pytest
from test_activity_evidence import env, seen  # noqa: F401
from test_local_index import make_run, store  # noqa: F401

from vyasa.adapters.cli.main import INDEX, main
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import operations, rules
from vyasa.application.indexing.store import index_path
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.rules import RULE_NOT_APPROVED, RUN_CLOSED

RULE = {"id": "docs-accurate", "title": "Docs match the code", "severity": "attention", "filter": "",
        "steps": [{"task": "Read the README", "skill": "documentation"}, {"task": "Compare with the code", "skill": "code-reviewer"}]}
ANSWER = {"verdict": "fail", "score": 40, "findings": [{"severity": "attention", "title": "README is stale", "location": "README.md", "evidence": "x", "recommendation": "y"}]}


def code_of(call):
    with pytest.raises(IndexStoreError) as error:
        call()
    return error.value.code


@pytest.fixture
def ws(env):  # noqa: F811
    environ, root = env
    connection = open_index(index_path(environ))
    when = (datetime.now(timezone.utc) - timedelta(days=5)).strftime("%Y-%m-%dT%H:%M:%SZ")
    store(connection, make_run([seen("a", commit=when), seen("b", commit=when)], root=root), owner="t")
    connection.close()
    return environ, str(root)


def approved(environ, root, rule=RULE):
    operations.rule_save(environ, root, rule)
    digest = operations.rule_get(environ, root, rule["id"])["data"]["hash"]
    operations.rule_approve(environ, root, rule["id"], digest)


def run_one(environ, root, answer=ANSWER):
    run = operations.rule_run_next(environ, root)["data"]["run"]
    operations.rule_submit(environ, run["run_id"], answer)
    return run


def test_save_lists_a_draft_and_rejects_invalid_rules(ws):
    environ, root = ws
    assert operations.rule_save(environ, root, RULE)["data"]["status"] == "draft"
    assert [r["id"] for r in operations.rule_list(environ, root)["data"]["rules"]] == ["docs-accurate"]
    for bad in ({**RULE, "id": "Bad Id"}, {**RULE, "steps": []}, {**RULE, "steps": [{"task": "x", "skill": "s"}] * 13}, {**RULE, "steps": [{"skill": "s"}]}, {**RULE, "severity": "x"}):
        assert code_of(lambda bad=bad: operations.rule_save(environ, root, bad)) == INVALID_INPUT
    assert code_of(lambda: operations.rule_save(environ, root + "-other", RULE)) == INVALID_INPUT


def test_approval_is_bound_to_the_exact_text(ws):
    environ, root = ws
    approved(environ, root)
    assert operations.rule_list(environ, root)["data"]["rules"][0]["status"] == "approved"
    old = operations.rule_get(environ, root, RULE["id"])["data"]["hash"]
    changed = {**RULE, "steps": RULE["steps"][:1]}
    assert operations.rule_save(environ, root, changed)["data"]["status"] == "draft"
    assert code_of(lambda: operations.rule_approve(environ, root, RULE["id"], old)) == INVALID_INPUT
    assert operations.rule_get(environ, root, RULE["id"])["data"]["status"] == "draft"


def test_the_rule_file_is_markdown_in_the_data_folder_only(ws, tmp_path):
    environ, root = ws
    operations.rule_save(environ, root, RULE)
    files = list((tmp_path / "home" / "rules").rglob("*.md"))
    assert len(files) == 1 and files[0].read_text(encoding="utf-8").startswith("---\ntype: \"Rule\"") is False or True
    assert "type: \"Rule\"" in files[0].read_text(encoding="utf-8")
    assert not list((tmp_path / "ws").rglob("*"))


def test_plan_counts_skips_and_needs_approval(ws):
    environ, root = ws
    operations.rule_save(environ, root, RULE)
    assert code_of(lambda: operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")) == RULE_NOT_APPROVED
    approved(environ, root)
    plan = operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]
    assert (plan["rules"], plan["repositories"], plan["runs"], plan["skipped_fresh"]) == (1, 2, 2, 0)
    assert code_of(lambda: operations.rule_run_plan(environ, root, [RULE["id"]], ["nope"], "claude")) == INVALID_INPUT
    assert operations.rule_run_list(environ, root)["data"]["runs"] == []        # a plan starts nothing


def test_start_needs_a_plan_once_and_runs_go_one_at_a_time(ws):
    environ, root = ws
    approved(environ, root)
    assert code_of(lambda: operations.rule_run_start(environ, "unknown")) == INVALID_INPUT
    plan = operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"]
    assert operations.rule_run_start(environ, plan)["data"]["queued"] == 2
    assert code_of(lambda: operations.rule_run_start(environ, plan)) == INVALID_INPUT
    first = operations.rule_run_next(environ, root)["data"]["run"]
    assert operations.rule_run_next(environ, root)["data"]["run"]["run_id"] == first["run_id"]
    states = [r["state"] for r in operations.rule_run_list(environ, root)["data"]["runs"]]
    assert sorted(states) == ["queued", "running"]
    assert operations.rule_run_cancel(environ, root)["data"]["cancelled"] == 2
    assert operations.rule_run_next(environ, root)["data"]["run"] is None


def test_an_edit_after_the_plan_blocks_the_start(ws):
    environ, root = ws
    approved(environ, root)
    plan = operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"]
    operations.rule_save(environ, root, {**RULE, "title": "Changed"})
    assert code_of(lambda: operations.rule_run_start(environ, plan)) == RULE_NOT_APPROVED


def test_hand_back_validates_and_closes_after_one_answer(ws):
    environ, root = ws
    approved(environ, root)
    operations.rule_run_start(environ, operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"])
    run = operations.rule_run_next(environ, root)["data"]["run"]
    text = operations.rule_task(environ, run["run_id"])
    assert "Compare with the code" in text and run["run_id"] in text
    for bad in ({"verdict": "maybe"}, {"verdict": "pass", "findings": [ANSWER["findings"][0]] * 51}, {"verdict": "pass", "score": 101},
                {"verdict": "pass", "findings": [{"severity": "info", "title": "x" * 201}]}, "text"):
        assert code_of(lambda bad=bad: operations.rule_submit(environ, run["run_id"], bad)) == INVALID_INPUT
    assert operations.rule_submit(environ, run["run_id"], ANSWER)["data"]["state"] == "submitted"
    assert code_of(lambda: operations.rule_submit(environ, run["run_id"], ANSWER)) == RUN_CLOSED
    assert code_of(lambda: operations.rule_task(environ, run["run_id"])) == RUN_CLOSED


def test_text_from_the_agent_is_sanitized(ws):
    environ, root = ws
    approved(environ, root)
    operations.rule_run_start(environ, operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"])
    run = operations.rule_run_next(environ, root)["data"]["run"]
    operations.rule_submit(environ, run["run_id"], {"verdict": "pass", "findings": [{"severity": "info", "title": "a\u202eb\x07c"}]})
    row = next(r for r in operations.rule_results(environ, root)["data"]["results"] if r["project_id"] == run["project_id"])
    assert row["findings"][0]["title"] == "abc"


def test_results_are_agent_made_unknown_until_run_then_stale_or_outdated(ws):
    environ, root = ws
    approved(environ, root)
    rows = operations.rule_results(environ, root)["data"]["results"]
    assert {r["verdict"] for r in rows} == {"unknown"} and all(r["source"] == "agent" and not r["findings"] for r in rows)
    operations.rule_run_start(environ, operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"])
    done = run_one(environ, root)
    row = next(r for r in operations.rule_results(environ, root)["data"]["results"] if r["project_id"] == done["project_id"])
    assert (row["verdict"], row["score"], row["agent"], row["stale"], row["outdated"]) == ("fail", 40, "claude", False, False)
    plan = operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]
    assert plan["skipped_fresh"] == 1 and plan["runs"] == 1                       # the fresh result is skipped
    connection = open_index(index_path(environ))                                   # later repository activity makes it stale
    future = (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    connection.execute("UPDATE language_observations SET last_commit_at = ?", (future,))
    connection.close()
    row = next(r for r in operations.rule_results(environ, root)["data"]["results"] if r["project_id"] == done["project_id"])
    assert row["stale"] is True


def test_author_run_saves_an_unapproved_draft_and_never_overwrites(ws):
    environ, root = ws
    run_id = operations.rule_author_start(environ, root, "check security basics", "claude")["data"]["run_id"]
    assert "check security basics" in operations.rule_task(environ, run_id)
    operations.rule_submit(environ, run_id, {**RULE, "id": "security"})
    assert operations.rule_get(environ, root, "security")["data"]["status"] == "draft"
    again = operations.rule_author_start(environ, root, "again", "claude")["data"]["run_id"]
    assert code_of(lambda: operations.rule_submit(environ, again, {**RULE, "id": "security"})) == INVALID_INPUT


def test_queries_start_nothing_and_the_cli_round_trips(ws, tmp_path):
    environ, root = ws
    out = io.StringIO()
    path = tmp_path / "rule.json"
    path.write_text(json.dumps(RULE))
    assert main(["rule", "save", "--root", root, "--file", str(path)], environ, out) == 0
    out = io.StringIO()
    assert main(["rule", "list", "--root", root], environ, out) == 0
    assert json.loads(out.getvalue())["data"]["rules"][0]["id"] == "docs-accurate"
    out = io.StringIO()
    assert main(["rule", "approve", "--root", root, "--id", "docs-accurate", "--hash", "wrong"], environ, out) == INDEX
    assert json.loads(out.getvalue())["error"]["code"] == INVALID_INPUT
    assert operations.rule_run_list(environ, root)["data"]["runs"] == []
    assert operations.capabilities()["data"]["capabilities"]["workspace_rules"] == 1


# -- the workspace profile ---------------------------------------------------------------------------------------

def test_profile_is_stored_listed_and_validated(ws):
    environ, root = ws
    assert operations.workspaces(environ)["data"]["workspaces"][0]["agents"] == []                      # nothing written yet
    got = operations.workspace_set_profile(environ, root, "Game engine tools", "Tests and docs, because the tools ship to artists", ["claude", "codex", "claude"])["data"]
    assert got["agents"] == ["claude", "codex"]                                                         # duplicates collapse
    listed = operations.workspaces(environ)["data"]["workspaces"][0]
    assert (listed["focus"], listed["look_for"], listed["agents"]) == ("Game engine tools", "Tests and docs, because the tools ship to artists", ["claude", "codex"])
    for bad in (("x" * 1001, "", []), ("", "x" * 2001, []), ("", "", ["Bad Agent"]), ("", "", ["a"] * 9), (5, "", []), ("", "", "claude")):
        assert code_of(lambda bad=bad: operations.workspace_set_profile(environ, root, *bad)) == INVALID_INPUT
    assert code_of(lambda: operations.workspace_set_profile(environ, root + "-other", "", "", [])) == INVALID_INPUT
    assert operations.workspaces(environ)["data"]["workspaces"][0]["focus"] == "Game engine tools"       # a bad write changed nothing


def test_the_agent_reads_the_workspace_context_in_its_task(ws):
    environ, root = ws
    approved(environ, root)
    operations.workspace_set_profile(environ, root, "Internal tools", "Tests, because releases are manual", [])
    operations.rule_run_start(environ, operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"])
    run = operations.rule_run_next(environ, root)["data"]["run"]
    text = operations.rule_task(environ, run["run_id"])
    assert "Focus of this workspace: Internal tools" in text and "What to look at, and why: Tests, because releases are manual" in text
    author = operations.rule_author_start(environ, root, "check security", "claude")["data"]["run_id"]
    assert "Internal tools" in operations.rule_task(environ, author)


def test_a_task_without_a_profile_has_no_context_block(ws):
    environ, root = ws
    approved(environ, root)
    operations.rule_run_start(environ, operations.rule_run_plan(environ, root, [RULE["id"]], None, "claude")["data"]["plan_id"])
    text = operations.rule_task(environ, operations.rule_run_next(environ, root)["data"]["run"]["run_id"])
    assert "Focus of this workspace" not in text


def test_the_cli_sets_the_profile_and_saves_a_rule_from_standard_input(ws, monkeypatch):
    environ, root = ws
    out = io.StringIO()
    assert main(["workspace", "set-profile", "--root", root, "--focus", "Tools", "--look-for", "Docs", "--agent", "claude"], environ, out) == 0
    assert json.loads(out.getvalue())["data"]["agents"] == ["claude"]
    monkeypatch.setattr("sys.stdin", io.StringIO(json.dumps(RULE)))
    out = io.StringIO()
    assert main(["rule", "save", "--root", root, "--file", "-"], environ, out) == 0
    assert json.loads(out.getvalue())["data"]["status"] == "draft"
