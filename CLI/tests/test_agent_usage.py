"""Agent token usage: readers, refresh, attribution, queries and cost. Fixture logs only; no real agent data."""

import json
import sqlite3
from pathlib import Path

import pytest

from test_local_index import ROOT, make_run, repo, store
from vyasa.adapters.agents import claude, codex, opencode
from vyasa.application import operations, usage
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.adapters.sqlite.database import open_index
from vyasa.application.indexing.store import index_path

APP = str(ROOT / "app")


def jl(path: Path, *rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(r if isinstance(r, str) else json.dumps(r) for r in rows) + "\n", encoding="utf-8")


def claude_line(mid, ts="2026-12-01T10:00:00.000Z", folder=APP, model="claude-sonnet-5-5", i=10, o=5, cr=100, cw=7, rid="r1"):
    return {"type": "assistant", "sessionId": "s1", "cwd": folder, "requestId": rid, "timestamp": ts,
            "message": {"id": mid, "model": model, "usage": {"input_tokens": i, "output_tokens": o,
                                                              "cache_read_input_tokens": cr, "cache_creation_input_tokens": cw}}}


def codex_rows(folder=APP, model="gpt-6", totals=((100, 40, 20, 5), (150, 40, 30, 8))):
    rows = [{"type": "session_meta", "timestamp": "2026-12-01T09:00:00Z", "payload": {"id": "c1", "cwd": folder}},
            {"type": "turn_context", "timestamp": "2026-12-01T09:00:01Z", "payload": {"cwd": folder, "model": model}}]
    for n, (i, c, o, r) in enumerate(totals):
        rows.append({"type": "event_msg", "timestamp": f"2026-12-01T09:0{n + 2}:00Z", "payload": {"type": "token_count", "info": {
            "total_token_usage": {"input_tokens": i, "cached_input_tokens": c, "output_tokens": o, "reasoning_output_tokens": r}}}})
    rows.append({"type": "event_msg", "timestamp": "2026-12-01T09:09:00Z", "payload": {"type": "token_count", "info": None}})
    return rows


def opencode_db(path: Path, folder=APP):
    connection = sqlite3.connect(path)
    connection.execute("CREATE TABLE message (id TEXT, session_id TEXT, data TEXT)")
    data = {"role": "assistant", "path": {"cwd": folder}, "cost": 0.5, "modelID": "big-pickle", "time": {"created": 1764583200000},
            "tokens": {"total": 0, "input": 30, "output": 10, "reasoning": 4, "cache": {"read": 6, "write": 2}}}
    connection.execute("INSERT INTO message VALUES ('m1', 'o1', ?)", (json.dumps(data),))
    connection.execute("INSERT INTO message VALUES ('m2', 'o1', ?)", ("not json",))
    connection.execute("INSERT INTO message VALUES ('m3', 'o1', ?)", (json.dumps({"role": "user"}),))
    connection.commit()
    connection.close()


@pytest.fixture
def env(tmp_path):
    jl(tmp_path / "claude" / "p" / "a.jsonl",
       claude_line("m1"), claude_line("m1", o=9), claude_line("m2", ts="2026-12-02T10:00:00Z", rid="r2"),
       claude_line("m3", model="<synthetic>", i=0, o=0, cr=0, cw=0), claude_line("m4", folder="/elsewhere", rid="r4"),
       "not json", json.dumps({"type": "user"}), claude_line("m5", model="mystery-1", rid="r5", folder=APP))
    jl(tmp_path / "claude" / "p" / "b.jsonl", claude_line("m1", o=9))  # the same call in a resumed session
    jl(tmp_path / "codex" / "2026" / "x.jsonl", *codex_rows(folder=APP + "/ui"))
    opencode_db(tmp_path / "opencode.db")
    home = tmp_path / "home"
    return {"VYASA_HOME": str(home), "VYASA_CLAUDE_DIR": str(tmp_path / "claude"), "VYASA_CODEX_DIR": str(tmp_path / "codex"),
            "VYASA_OPENCODE_DB": str(tmp_path / "opencode.db")}


@pytest.fixture
def indexed(env):
    connection = open_index(index_path(env))
    store(connection, make_run([repo("app")]))
    connection.close()
    return env


def q(env, **kw):
    return operations.usage_query(env, **kw)["data"]


# -- readers ------------------------------------------------------------------------------------


def test_claude_counts_a_message_once_and_skips_synthetic_and_malformed(env):
    records, skipped = claude.read(Path(env["VYASA_CLAUDE_DIR"]) / "p" / "a.jsonl")
    assert skipped == 1
    assert sorted(r.key.split("|")[0] for r in records) == ["m1", "m2", "m4", "m5"]
    m1 = next(r for r in records if r.key.startswith("m1"))
    assert (m1.input, m1.output, m1.cache_read, m1.cache_write) == (10, 9, 100, 7)  # the last line wins


def test_codex_records_increases_and_splits_cached_input(env):
    records, skipped = codex.read(next(Path(env["VYASA_CODEX_DIR"]).rglob("*.jsonl")))
    assert skipped == 0 and [(r.input, r.cache_read, r.output, r.reasoning) for r in records] == [(60, 40, 20, 5), (50, 0, 10, 3)]
    assert records[0].folder == APP + "/ui" and records[0].model == "gpt-6" and records[0].session == "c1"


def test_codex_counter_restart_is_not_negative():
    rows = codex_rows(totals=((100, 0, 10, 0), (20, 0, 5, 0)))
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as d:
        jl(Path(d) / "a.jsonl", *rows)
        records, _ = codex.read(Path(d) / "a.jsonl")
    assert [(r.input, r.output) for r in records] == [(100, 10), (20, 5)]


def test_opencode_folds_reasoning_into_output_and_skips_bad_rows(env):
    records, skipped = opencode.read(Path(env["VYASA_OPENCODE_DB"]))
    assert skipped == 1 and len(records) == 1
    r = records[0]
    assert (r.input, r.output, r.cache_read, r.cache_write, r.reasoning, r.cost, r.day) == (30, 14, 6, 2, 4, 0.5, "2025-12-01")


def test_a_missing_opencode_database_reads_nothing(tmp_path):
    assert opencode.read(tmp_path / "none.db") == ([], 1)


# -- refresh ------------------------------------------------------------------------------------


def test_refresh_reports_each_agent_and_skips_unchanged_sources(indexed):
    first = operations.usage_refresh(indexed)["data"]["agents"]
    by = {a["agent"]: a for a in first}
    assert {a["status"] for a in first} == {"ok"} and by["claude"]["sources_read"] == 2 and by["claude"]["records_skipped"] == 1
    again = {a["agent"]: a for a in operations.usage_refresh(indexed)["data"]["agents"]}
    assert all(a["sources_read"] == 0 for a in again.values()) and again["claude"]["sources_unchanged"] == 2


def test_refresh_marks_missing_agents_unavailable(indexed, tmp_path):
    env = dict(indexed, VYASA_CODEX_DIR=str(tmp_path / "nope"), VYASA_OPENCODE_DB=str(tmp_path / "nope.db"))
    by = {a["agent"]: a["status"] for a in operations.usage_refresh(env)["data"]["agents"]}
    assert by == {"claude": "ok", "codex": "unavailable", "opencode": "unavailable"}


def test_refresh_needs_an_index(env):
    with pytest.raises(IndexStoreError) as error:
        operations.usage_refresh(env)
    assert error.value.code == "INDEX_UNAVAILABLE"


def test_a_call_logged_in_two_files_counts_once(indexed):
    operations.usage_refresh(indexed)
    rows = {g["key"]: g for g in q(indexed, group_by="agent")["groups"]}
    # m1 (a.jsonl, output 9), m2, m4, m5: b.jsonl's copy of m1 is not counted
    assert rows["claude"]["input"] == 40 and rows["claude"]["output"] == 9 + 5 * 3


# -- queries ------------------------------------------------------------------------------------


def test_group_by_project_has_an_unmapped_group_and_names(indexed):
    operations.usage_refresh(indexed)
    groups = q(indexed, group_by="project")["groups"]
    keys = {g["key"]: g for g in groups}
    assert "unmapped" in keys and keys["unmapped"]["project_id"] is None  # /elsewhere
    mapped = [g for g in groups if g["key"] != "unmapped"]
    assert len(mapped) == 1 and mapped[0]["label"] == "app" and mapped[0]["sessions"] == 3  # claude, codex (subfolder), opencode
    assert groups == sorted(groups, key=lambda g: (-g["total"], g["key"]))


def test_group_by_day_and_date_range(indexed):
    operations.usage_refresh(indexed)
    days = {g["key"] for g in q(indexed, group_by="day")["groups"]}
    assert {"2026-12-01", "2026-12-02", "2025-12-01"} <= days
    ranged = {g["key"] for g in q(indexed, group_by="day", **{"from": "2026-12-02", "to": "2026-12-02"})["groups"]}
    assert ranged == {"2026-12-02"}


def test_group_by_model_and_agent_filter(indexed):
    operations.usage_refresh(indexed)
    models = {g["key"] for g in q(indexed, group_by="model", agent="claude")["groups"]}
    assert models == {"claude-sonnet-5-5", "mystery-1"}


def test_project_filters_exclude_unmapped(indexed):
    operations.usage_refresh(indexed)
    keys = {g["key"] for g in q(indexed, group_by="project", has_code=False)["groups"]}
    assert "unmapped" not in keys
    assert q(indexed, group_by="project", query="no-such-project")["groups"] == []


def test_pagination(indexed):
    operations.usage_refresh(indexed)
    first = q(indexed, group_by="model", limit=2)
    assert len(first["groups"]) == 2 and first["page"]["has_more"]
    second = q(indexed, group_by="model", limit=2, cursor=first["page"]["next_cursor"])
    assert {g["key"] for g in first["groups"]}.isdisjoint(g["key"] for g in second["groups"])


@pytest.mark.parametrize("bad", [{"group_by": "nope"}, {"group_by": "day", "from": "2026-13-45"}, {"group_by": "day", "agent": "x"},
                                 {"group_by": "day", "limit": 0}, {"group_by": "day", "from": 5}])
def test_invalid_queries(indexed, bad):
    with pytest.raises(IndexStoreError) as error:
        q(indexed, **bad)
    assert error.value.code == INVALID_INPUT


def test_bad_cursor(indexed):
    with pytest.raises(IndexStoreError) as error:
        q(indexed, group_by="day", cursor="zzz")
    assert error.value.code == "INVALID_CURSOR"


# -- cost ---------------------------------------------------------------------------------------


def test_cost_is_estimated_recorded_or_unpriced(indexed):
    operations.usage_refresh(indexed)
    by = {g["key"]: g for g in q(indexed, group_by="model")["groups"]}
    assert by["big-pickle"]["est_cost"] == 0.5 and by["big-pickle"]["unpriced_tokens"] == 0  # the recorded cost
    assert by["claude-sonnet-5-5"]["est_cost"] > 0
    assert by["mystery-1"]["est_cost"] is None and by["mystery-1"]["unpriced_tokens"] == 10 + 5 + 100 + 7
    assert q(indexed, group_by="model")["cost_note"]


def test_price_uses_the_longest_prefix():
    assert usage.price("claude-sonnet-5-5", 1_000_000, 0, 0, 0) == 3.0
    assert usage.price("unknown", 1, 1, 1, 1) is None


# -- summary, attribution and locality ---------------------------------------------------------


def test_summary_before_and_after_refresh(indexed):
    before = operations.usage_summary(indexed)["data"]
    assert before["totals"]["total"] == 0 and before["refreshed_at"] is None
    operations.usage_refresh(indexed)
    after = operations.usage_summary(indexed)["data"]
    assert after["totals"]["total"] > 0 and after["refreshed_at"] and {a["agent"] for a in after["agents"]} == {"claude", "codex", "opencode"}
    assert after["totals"]["sessions"] == 3


def test_a_new_checkout_claims_old_usage_on_the_next_refresh(env):
    connection = open_index(index_path(env))
    store(connection, make_run([repo("other")]))
    connection.close()
    operations.usage_refresh(env)
    assert all(g["key"] == "unmapped" for g in q(env, group_by="project")["groups"])
    connection = open_index(index_path(env))
    store(connection, make_run([repo("app")]))
    connection.close()
    operations.usage_refresh(env)
    assert any(g["key"] != "unmapped" for g in q(env, group_by="project")["groups"])


def test_results_expose_no_folders_or_log_paths(indexed):
    operations.usage_refresh(indexed)
    text = json.dumps([q(indexed, group_by=g) for g in ("project", "workspace", "agent", "model", "day")] + [operations.usage_summary(indexed)])
    assert "/elsewhere" not in text and "jsonl" not in text and "opencode.db" not in text and "app" not in json.dumps(
        [g["key"] for g in q(indexed, group_by="model")["groups"]])


def test_capability_is_advertised():
    assert operations.capabilities()["data"]["capabilities"]["agent_usage"] == 1


def test_runtime_actions_and_cli_agree(indexed):
    import asyncio
    import gc
    import io

    from nikhi.adhara_sutra import ApplicationTestClient

    from vyasa.adapters.cli.main import main
    from vyasa.adapters.runtime.app import create_app

    async def go(action, payload=None):
        async with ApplicationTestClient(create_app(indexed)) as client:
            return await client.dispatch(action, payload)

    def call(action, payload=None):
        try:
            return asyncio.run(go(action, payload))
        finally:
            gc.collect()  # application names must be unique among live objects

    refreshed = call("usage.refresh")
    queried = call("usage.query", {"group_by": "agent"})
    summary = call("usage.summary")
    unknown = call("usage.query", {"group_by": "agent", "bogus": 1})
    bad = call("usage.query", {"group_by": "nope"})
    assert {a["agent"] for a in refreshed["data"]["data"]["agents"]} == {"claude", "codex", "opencode"}
    assert summary["data"]["data"]["totals"]["total"] > 0
    assert not unknown["success"] and bad["error"]["code"] == "INVALID_INPUT"
    out = io.StringIO()
    assert main(["usage", "query", "--group-by", "agent"], indexed, out, io.StringIO()) == 0
    assert json.loads(out.getvalue()) == queried["data"]


def test_an_unreadable_source_is_skipped_without_failing(indexed, monkeypatch):
    real = claude.read

    def broken(path):
        if path.name == "a.jsonl":
            raise PermissionError(str(path))
        return real(path)

    monkeypatch.setitem(usage.READERS, "claude", type("R", (), {"sources": staticmethod(claude.sources), "read": staticmethod(broken)}))
    by = {a["agent"]: a for a in operations.usage_refresh(indexed)["data"]["agents"]}
    assert by["claude"]["sources_read"] == 1 and by["claude"]["records_skipped"] == 1


def test_usage_reads_on_an_index_not_yet_migrated_for_usage_report_nothing(tmp_path):
    import shutil

    steps = tmp_path / "old"
    steps.mkdir()
    for file in sorted(Path(__file__).parents[1].joinpath("src/vyasa/adapters/sqlite/migrations").glob("*.sql")):
        if int(file.name.split("_")[0]) <= 13:
            shutil.copy(file, steps / file.name)
    open_index(tmp_path / "i.sqlite3", migrations=steps).close()
    reader = open_index(tmp_path / "i.sqlite3", read_only=True)
    summary = usage.summary(reader)["data"]
    assert summary["totals"]["total"] == 0 and summary["refreshed_at"] is None and {a["status"] for a in summary["agents"]} == {"unavailable"}
    assert usage.query(reader, group_by="day")["data"]["groups"] == []
    reader.close()
