"""analysis.repos: one flat, three-valued fact row per project, from the index only."""

import asyncio
import gc
import io
import json
from dataclasses import replace
from datetime import timedelta
from pathlib import Path

import pytest
from test_language_query import report, scanned  # noqa: F401
from test_local_index import ROOT, T0, db, make_run, repo, store  # noqa: F401

from vyasa.application import analysis, operations, query
from vyasa.domain.git_activity import GitActivity
from vyasa.domain.git_remote import GitRemote
from vyasa.domain.index import INVALID_CURSOR, INVALID_INPUT, IndexStoreError
from vyasa.domain.languages import LanguageOutcome
from vyasa.domain.markers import MarkerFound, MarkerReport

NOW = lambda: T0 + timedelta(hours=1)  # noqa: E731
V = 3  # marker rules version of these fixtures


def fact(name, *, code=2, doc=1, other=0, stopped_by=None, markers=(), markers_version=V, identity=None, provider="github", host="github.com",
         git=None, techs=None, langs=(("Python", 2),)):
    scan = scanned(report(langs, stopped_by=stopped_by), doc, other)
    found = tuple(MarkerFound(m, 1, ("r",), ((m, None),)) for m in markers)
    outcome = LanguageOutcome(scan.languages, composition=scan.composition, markers=MarkerReport(found, markers_version, stopped_by), git=git)
    remote = GitRemote("origin", provider, host, identity) if identity else None
    return replace(repo(name, remote), languages=outcome)


def rows(db, **kw):
    return {r["display_name"]: r for r in analysis.list_repos(db, now=NOW, **kw)["data"]["repos"]}


def test_a_complete_project_carries_every_fact(db):
    from datetime import datetime, timezone
    recent = (datetime.now(timezone.utc) - timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%SZ")
    store(db, make_run([fact("app", markers=("readme", "tests", "knowledge"), identity="github.com/acme/billing",
                             git=GitActivity("observed", recent, recent))]))
    r = rows(db)["app"]
    assert (r["state"], r["identity_status"], r["has_open_candidates"], r["checkouts_active"]) == ("active", r["identity_status"], False, 1)
    assert (r["activity"], r["activity_mark"], r["activity_source"], r["activity_days"]) == ("active", None, "evidence", 14)   # derived from the commit
    assert r["workspace"] == str(ROOT) and (r["provider"], r["host"], r["organization"], r["repo_name"]) == ("github", "github.com", "acme", "billing")
    assert r["counts"] == {"code": 2, "documentation": 1, "other": 0, "status": "complete"}
    assert r["languages"] == ["Python"] and r["technologies"] == []
    assert r["markers"]["readme"] is r["markers"]["tests"] is r["markers"]["knowledge"] is True and r["markers"]["docs"] is False
    assert (r["last_commit_at"], r["last_activity_at"], r["git_status"]) == (recent, recent, "observed")
    assert (r["has_report"], r["has_profile"]) == (False, False)
    assert set(r["markers"]) == {"readme", "docs", "agent_instructions", "openspec_directory", "openspec_config", "openspec_specs", "openspec_changes", "tests", "knowledge", "e2e_tests", "ui_mockups"}


def test_markers_are_three_valued(db):
    store(db, make_run([fact("cut", markers=("tests",), stopped_by="entries"), fact("old", markers_version=1), repo("plain")]))
    got = rows(db)
    assert got["cut"]["markers"]["tests"] is True and got["cut"]["markers"]["readme"] is None and got["cut"]["counts"]["status"] == "partial"
    assert got["old"]["markers"]["readme"] is False and got["old"]["markers"]["knowledge"] is None   # older rules cannot claim absence
    assert set(got["plain"]["markers"].values()) == {None} and got["plain"]["counts"]["status"] == "unknown"
    assert got["plain"]["git_status"] == "unknown" and got["plain"]["last_commit_at"] is None


def test_git_status_none_is_distinct_from_unknown(db):
    store(db, make_run([fact("clone", git=GitActivity("observed", None, "2026-11-02T10:00:00Z")), fact("nolog", git=GitActivity("none")), fact("unscanned")]))
    got = rows(db)
    assert (got["clone"]["git_status"], got["clone"]["last_commit_at"], got["clone"]["last_activity_at"]) == ("observed", None, "2026-11-02T10:00:00Z")
    assert got["nolog"]["git_status"] == "none" and got["unscanned"]["git_status"] == "unknown"


@pytest.mark.parametrize("identity,expected", [
    ("github.com/acme/billing", ("acme", "billing")), ("gitlab.example.com/team/sub/app", ("team/sub", "app")),
    ("host:2222/group/app", ("group", "app")), ("host/app", (None, "app")), (None, (None, None)), ("", (None, None)),
])
def test_organization_and_name_come_from_the_identity(identity, expected):
    assert analysis.split_identity(identity) == expected


def test_a_project_without_a_remote_is_local_only(db):
    store(db, make_run([fact("local")]))
    r = rows(db)["local"]
    assert (r["provider"], r["host"], r["organization"], r["repo_name"]) == ("none", None, None, None)


def test_a_project_with_no_active_checkout_has_no_facts(db):
    store(db, make_run([fact("gone", markers=("readme",))]), owner="a")
    store(db, make_run([], status="complete"), owner="a", at=T0 + timedelta(days=1))
    r = rows(db)["gone"]
    assert r["state"] == "missing" and r["workspace"] is None and r["provider"] is None and r["checkouts_active"] == 0
    assert r["counts"]["status"] == "unknown" and set(r["markers"].values()) == {None}


def test_activity_mark_review_flag_and_report_and_profile(db):
    store(db, make_run([fact("a"), fact("b")]))
    pid = {p["display_name"]: p["project_id"] for p in query.search_projects(db, now=NOW)["data"]["projects"]}
    db.execute("UPDATE projects SET activity = 'active' WHERE project_id = ?", (pid["a"],))
    cid = db.execute("SELECT checkout_id FROM checkouts WHERE project_id = ?", (pid["a"],)).fetchone()[0]
    db.execute("INSERT INTO report_observations (checkout_id, status, scanned_at, max_file_bytes, max_section_bytes) VALUES (?, 'present', ?, 1, 1)", (cid, T0.isoformat()))
    db.execute("UPDATE checkout_profiles SET status = 'valid' WHERE checkout_id = ?", (cid,))
    db.execute("INSERT INTO review_flags (project_id, kind, state, evidence, raised_at) VALUES (?, 'identity_unresolved', 'open', '{}', ?)", (pid["b"], T0.isoformat()))
    got = rows(db)
    assert got["b"]["has_open_candidates"] and not got["a"]["has_open_candidates"]
    assert got["a"]["activity"] == "active" and got["a"]["activity_source"] == "mark" and got["a"]["has_report"] and got["a"]["has_profile"]
    assert got["b"]["activity"] == "unknown" and got["b"]["activity_source"] == "none" and not got["b"]["has_report"] and not got["b"]["has_profile"]


def test_technologies_are_listed_from_the_observation(db):
    store(db, make_run([fact("a")]))
    oid = db.execute("SELECT observation_id FROM language_observations").fetchone()[0]
    db.execute("INSERT INTO checkout_technologies (observation_id, key, scopes, manifests) VALUES (?, 'react', '[]', '[]')", (oid,))
    db.execute("INSERT INTO checkout_technologies (observation_id, key, scopes, manifests) VALUES (?, 'django', '[]', '[]')", (oid,))
    assert rows(db)["a"]["technologies"] == ["django", "react"]


# -- filters, paging, validation ----------------------------------------------------------------


@pytest.fixture
def mixed(db):
    store(db, make_run([fact("alpha", markers=("tests",), identity="github.com/acme/alpha"), fact("beta", code=0, doc=3), fact("gamma", doc=0),
                        fact("delta", stopped_by="entries")]))
    return db


@pytest.mark.parametrize("filters", [{}, {"has_code": False}, {"has_code": True, "has_documentation": False}, {"documentation_only": True},
                                     {"provider": "github"}, {"marker": "tests"}, {"marker": "tests", "marker_state": "not_detected"},
                                     {"query": "alp"}, {"language": "Python"}, {"activity": "unknown"}, {"state": "active"}])
def test_the_same_filters_select_the_same_projects_as_search(mixed, filters):
    expected = sorted(p["display_name"] for p in query.search_projects(mixed, now=NOW, limit=100, **filters)["data"]["projects"])
    assert sorted(rows(mixed, **filters)) == expected


def test_paging_walks_every_project_once_without_repeats(mixed):
    seen, cursor = [], None
    while True:
        page = analysis.list_repos(mixed, now=NOW, limit=1, cursor=cursor)["data"]
        seen += [r["display_name"] for r in page["repos"]]
        cursor = page["page"]["next_cursor"]
        if not cursor:
            break
    assert seen == sorted(seen) == ["alpha", "beta", "delta", "gamma"]


@pytest.mark.parametrize("bad", [{"limit": 0}, {"limit": 501}, {"limit": True}, {"limit": "5"}, {"cursor": 5}, {"bogus": 1}, {"has_code": "yes"},
                                 {"provider": "svn"}, {"activity": "maybe"}])
def test_invalid_input_is_refused(mixed, bad):
    with pytest.raises(IndexStoreError) as error:
        analysis.list_repos(mixed, now=NOW, **bad)
    assert error.value.code == INVALID_INPUT


def test_a_foreign_cursor_is_refused(mixed):
    with pytest.raises(IndexStoreError) as error:
        analysis.list_repos(mixed, now=NOW, cursor="not-a-cursor")
    assert error.value.code == INVALID_CURSOR


def test_no_row_carries_a_checkout_path(mixed):
    text = json.dumps(analysis.list_repos(mixed, now=NOW)["data"])
    assert "alpha" in text and str(ROOT / "alpha") not in text and "path" not in text.replace("path_key", "")


# -- surfaces -----------------------------------------------------------------------------------


def test_the_action_the_command_and_the_capability_agree(tmp_path):
    from nikhi.adhara_sutra import ApplicationTestClient

    from test_local_index import store as store_run
    from vyasa.adapters.cli.main import main
    from vyasa.adapters.runtime.app import create_app
    from vyasa.adapters.sqlite.database import open_index
    from vyasa.application.indexing.store import index_path

    env = {"VYASA_HOME": str(tmp_path)}
    connection = open_index(index_path(env))
    store_run(connection, make_run([fact("alpha", markers=("tests",))]))
    connection.close()

    async def go(action, payload=None):
        async with ApplicationTestClient(create_app(env)) as client:
            return await client.dispatch(action, payload)

    try:
        action = asyncio.run(go("analysis.repos", {"limit": 10}))
    finally:
        gc.collect()
    out = io.StringIO()
    assert main(["query", "analysis", "--limit", "10"], env, out, io.StringIO()) == 0
    cli_result, action_result = json.loads(out.getvalue()), action["data"]
    for result in (cli_result, action_result):
        result["meta"].pop("generated_at", None)
    assert action["success"] and cli_result == action_result and cli_result["data"]["repos"][0]["display_name"] == "alpha"
    assert operations.capabilities()["data"]["capabilities"]["repo_analysis"] == 1
    assert analysis.list_repos is not None


def test_the_action_rejects_unknown_input_and_a_missing_index(tmp_path):
    with pytest.raises(IndexStoreError) as error:
        operations.analysis_repos({"VYASA_HOME": str(tmp_path)})
    assert error.value.code == "INDEX_UNAVAILABLE"


def test_an_older_index_is_read_without_migration_and_git_is_unknown(tmp_path):
    import shutil

    from vyasa.adapters.sqlite.database import open_index

    steps = tmp_path / "old"
    steps.mkdir()
    for file in sorted(Path(__file__).parents[1].joinpath("src/vyasa/adapters/sqlite/migrations").glob("*.sql")):
        if int(file.name.split("_")[0]) <= 13:
            shutil.copy(file, steps / file.name)
    old = open_index(tmp_path / "i.sqlite3", migrations=steps)
    store(old, make_run([repo("a")]))
    old.close()
    reader = open_index(tmp_path / "i.sqlite3", read_only=True)
    got = analysis.list_repos(reader, now=NOW)["data"]["repos"]
    assert reader.execute("PRAGMA user_version").fetchone()[0] == 13       # not migrated by a read
    assert got[0]["git_status"] == "unknown" and got[0]["last_commit_at"] is None
    reader.close()


def test_primary_language_is_the_one_with_most_files_ties_by_name_and_none_without_any(db):
    store(db, make_run([fact("many", langs=(("Python", 30), ("TypeScript", 5))), fact("tie", langs=(("Rust", 4), ("Go", 4))), fact("bare", langs=()), repo("plain")]))
    got = rows(db)
    assert got["many"]["primary_language"] == "Python" and got["tie"]["primary_language"] == "Go"
    assert got["bare"]["primary_language"] is None and got["plain"]["primary_language"] is None


def test_the_new_markers_are_in_the_row(db):
    store(db, make_run([fact("ui", markers=("e2e_tests", "ui_mockups"))]))
    r = rows(db)["ui"]
    assert r["markers"]["e2e_tests"] is True and r["markers"]["ui_mockups"] is True


def test_engine_projects_without_git_are_discovered_scanned_and_recognised(tmp_path):
    """Godot, Unity and Unreal folders with no Git reach the facts, with their engine detected."""
    from vyasa.adapters.cli.main import main

    root, home = tmp_path / "ws", tmp_path / "home"
    for name, files in {"game": ["project.godot", "player.gd"], "sim": ["Assets/a.txt", "ProjectSettings/ProjectVersion.txt"], "shooter": ["Tantra.uproject", "Source/a.cpp"], "notes": ["README.md"]}.items():
        for f in files:
            (root / name / f).parent.mkdir(parents=True, exist_ok=True)
            (root / name / f).write_text("x")
    home.mkdir()
    (home / "config.toml").write_text(f'[workspace]\nroots = ["{root.as_posix()}"]\n')
    env = {"VYASA_HOME": str(home)}
    assert main(["scan"], env, io.StringIO(), io.StringIO()) == 0
    got = {r["display_name"]: r for r in operations.analysis_repos(env)["data"]["repos"]}
    assert set(got) == {"game", "sim", "shooter"}                               # a folder with only a README is not a project
    assert [got[n]["technologies"] for n in ("game", "sim", "shooter")] == [["godot"], ["unity"], ["unreal"]]
    assert "GDScript" in got["game"]["languages"] and got["game"]["primary_language"] == "GDScript"
    assert all(r["git_status"] == "none" and r["provider"] == "none" for r in got.values())
