"""Activity from evidence: the newest file change, the workspace window, the owner's mark as an override."""

import io
import json
import os
import shutil
import time
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from test_language_query import report, scanned  # noqa: F401
from test_local_index import ROOT, make_run, repo, store  # noqa: F401

from vyasa.adapters.cli.main import INDEX, main
from vyasa.adapters.filesystem.checkout_walk import walk_checkout
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import analysis, operations, query
from vyasa.application.configuration import workspace_settings
from vyasa.application.indexing.store import index_path
from vyasa.application.scanning.checkout_scan import scan_checkout
from vyasa.application.scanning.file_composition import default_file_types
from vyasa.domain.file_composition import DEFAULT_EXCLUSIONS, WalkLimits
from vyasa.domain.git_activity import GitActivity
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.languages import LanguageOutcome

NOW = datetime.now(timezone.utc)
iso = lambda days: (NOW - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731


def seen(name, *, commit=None, change=None, last=None, root=ROOT):
    scan = scanned(report((("Python", 1),)), 1, 0)
    git = GitActivity("observed", commit, last or commit) if (commit or last) else GitActivity("none")
    return replace(repo(name, root=root), languages=LanguageOutcome(scan.languages, composition=scan.composition, git=git, changed_at=change))


@pytest.fixture
def db(tmp_path):
    connection = open_index(tmp_path / "i.sqlite3")
    yield connection
    connection.close()


def facts(db):
    return {r["display_name"]: r for r in analysis.list_repos(db)["data"]["repos"]}


# -- the newest file change -----------------------------------------------------------------------


def touch(path: Path, days_ago: float = 0):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("x")
    stamp = time.time() - days_ago * 86400
    os.utime(path, (stamp, stamp))
    return stamp


def walk(root):
    return walk_checkout(root, WalkLimits(), DEFAULT_EXCLUSIONS)


def test_the_newest_file_change_is_found(tmp_path):
    touch(tmp_path / "a.py", 30)
    newest = touch(tmp_path / "src" / "b.py", 2)
    assert walk(tmp_path).newest == pytest.approx(newest, abs=1)


def test_a_modification_time_in_the_future_is_ignored(tmp_path):
    old = touch(tmp_path / "a.py", 10)
    touch(tmp_path / "b.py", -365)
    assert walk(tmp_path).newest == pytest.approx(old, abs=1)


def test_excluded_folders_do_not_count(tmp_path):
    old = touch(tmp_path / "a.py", 20)
    touch(tmp_path / "node_modules" / "x" / "i.js", 0)
    touch(tmp_path / ".git" / "index", 0)
    touch(tmp_path / "dist" / "out.js", 0)
    assert walk(tmp_path).newest == pytest.approx(old, abs=1)


def test_a_checkout_with_no_files_has_no_change_time(tmp_path):
    (tmp_path / "empty").mkdir()
    assert walk(tmp_path).newest is None


def test_the_scan_reports_it_as_an_iso_time(tmp_path):
    stamp = touch(tmp_path / "a.py", 4)
    scanned_ = scan_checkout(tmp_path, default_file_types())
    assert scanned_.changed_at == datetime.fromtimestamp(stamp, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_it_is_stored_with_the_observation_and_failed_or_old_ones_stay_unknown(db):
    failed = replace(repo("failed"), languages=LanguageOutcome(failed="detection_error", changed_at=iso(1)))
    store(db, make_run([seen("a", change=iso(5)), failed, repo("plain")]))
    got = {Path(r["path"]).name: r["last_change_at"] for r in db.execute("SELECT c.path, o.last_change_at FROM language_observations o JOIN checkouts c USING (checkout_id)")}
    assert got == {"a": iso(5), "failed": None}
    assert facts(db)["a"]["last_change_at"] == iso(5) and facts(db)["plain"]["last_change_at"] is None


# -- effective activity ---------------------------------------------------------------------------


def act(db, name):
    r = facts(db)[name]
    return r["activity"], r["activity_source"], r["activity_mark"]


def mark(db, name, value):
    db.execute("UPDATE projects SET activity = ? WHERE project_id = (SELECT project_id FROM projects WHERE display_name = ?)", (value, name))


def test_each_kind_of_evidence_decides(db):
    store(db, make_run([seen("recent-commit", commit=iso(3)), seen("recent-change", change=iso(2)), seen("old", commit=iso(40), change=iso(40)),
                        seen("reflog-only", last=iso(3)), seen("commit-old-file-new", commit=iso(60), change=iso(1)), repo("nothing")]))
    assert act(db, "recent-commit") == ("active", "evidence", None) and act(db, "recent-change") == ("active", "evidence", None)
    assert act(db, "old") == ("inactive", "evidence", None) and act(db, "commit-old-file-new")[0] == "active"
    assert act(db, "reflog-only")[0] == "active"                      # the reflog time is used only when nothing else exists
    assert act(db, "nothing") == ("unknown", "none", None)


def test_the_reflog_is_ignored_when_a_commit_or_file_time_exists(db):
    store(db, make_run([seen("a", commit=iso(60), last=iso(1))]))       # a recent checkout does not make an old project active
    assert act(db, "a")[0] == "inactive"


def test_the_window_boundary(db):
    store(db, make_run([seen("inside", commit=iso(13.9)), seen("outside", commit=iso(14.1))]))
    assert act(db, "inside")[0] == "active" and act(db, "outside")[0] == "inactive"


def test_a_mark_wins_and_auto_clears_it(db):
    store(db, make_run([seen("a", commit=iso(1)), seen("b", commit=iso(90))]))
    mark(db, "a", "inactive"); mark(db, "b", "active")
    assert act(db, "a") == ("inactive", "mark", "inactive") and act(db, "b") == ("active", "mark", "active")
    mark(db, "a", None); mark(db, "b", None)
    assert act(db, "a") == ("active", "evidence", None) and act(db, "b") == ("inactive", "evidence", None)


def test_a_rescan_never_overwrites_a_mark(db):
    store(db, make_run([seen("a", commit=iso(90))]))
    mark(db, "a", "active")
    store(db, make_run([seen("a", commit=iso(80))]), at=datetime(2026, 1, 2, tzinfo=timezone.utc))
    assert act(db, "a") == ("active", "mark", "active")


def test_the_window_is_per_workspace_and_changes_the_answer(db):
    other = Path("/other")
    store(db, make_run([seen("one", commit=iso(20), root=ROOT)], root=ROOT))
    store(db, make_run([seen("two", commit=iso(20), root=other)], root=other))
    assert act(db, "one")[0] == act(db, "two")[0] == "inactive"
    workspace_settings.write_days(db, str(other), 60)
    assert act(db, "one")[0] == "inactive" and act(db, "two")[0] == "active"
    assert facts(db)["two"]["activity_days"] == 60 and facts(db)["one"]["activity_days"] == 14
    workspace_settings.write_days(db, str(other), 14)
    assert act(db, "two")[0] == "inactive"


def test_search_details_and_the_filter_use_the_effective_activity(db):
    store(db, make_run([seen("new", commit=iso(2)), seen("old", commit=iso(50)), seen("pinned", commit=iso(50)), repo("none")]))
    mark(db, "pinned", "active")
    items = {p["display_name"]: p for p in query.search_projects(db)["data"]["projects"]}
    assert items["new"]["activity"] == "active" and items["new"]["activity_source"] == "evidence" and items["new"]["activity_mark"] is None
    assert items["pinned"]["activity_source"] == "mark" and items["none"]["activity"] == "unknown" and items["none"]["activity_source"] == "none"
    names = lambda activity: sorted(p["display_name"] for p in query.search_projects(db, activity=activity)["data"]["projects"])  # noqa: E731
    assert names("active") == ["new", "pinned"] and names("inactive") == ["old"] and names("unknown") == ["none"]
    assert sorted(facts_filtered(db, "active")) == ["new", "pinned"]
    detail = query.get_project(db, items["old"]["project_id"])["data"]
    assert (detail["activity"], detail["activity_mark"], detail["activity_source"]) == ("inactive", None, "evidence")


def facts_filtered(db, activity):
    return {r["display_name"] for r in analysis.list_repos(db, activity=activity)["data"]["repos"]}


def test_an_index_older_than_the_evidence_reads_the_mark_only_without_migration(tmp_path):
    steps = tmp_path / "old"
    steps.mkdir()
    for file in sorted(Path(__file__).parents[1].joinpath("src/vyasa/adapters/sqlite/migrations").glob("*.sql")):
        if int(file.name.split("_")[0]) <= 17:
            shutil.copy(file, steps / file.name)
    old = open_index(tmp_path / "i.sqlite3", migrations=steps)
    store(old, make_run([repo("a"), repo("b")]))
    old.execute("UPDATE projects SET activity = 'active' WHERE project_id = (SELECT project_id FROM projects WHERE display_name = 'a')")
    old.close()
    reader = open_index(tmp_path / "i.sqlite3", read_only=True)
    got = facts(reader)
    assert (got["a"]["activity"], got["a"]["activity_source"]) == ("active", "mark") and (got["b"]["activity"], got["b"]["activity_source"]) == ("unknown", "none")
    assert got["a"]["activity_days"] == 14 and got["a"]["last_change_at"] is None
    assert {p["display_name"] for p in query.search_projects(reader, activity="active")["data"]["projects"]} == {"a"}
    assert reader.execute("PRAGMA user_version").fetchone()[0] == 17
    reader.close()


def test_migration_18_adds_the_column_and_the_table(db):
    assert db.execute("PRAGMA user_version").fetchone()[0] >= 18
    assert "last_change_at" in {r[1] for r in db.execute("PRAGMA table_info(language_observations)")}
    db.execute("INSERT INTO workspace_settings (root, activity_days) VALUES ('/w', 14)")
    for bad in (0, 3651):
        with pytest.raises(Exception):
            db.execute("INSERT INTO workspace_settings (root, activity_days) VALUES (?, ?)", (f"/x{bad}", bad))


# -- the setting and the operations -----------------------------------------------------------------


@pytest.fixture
def env(tmp_path):
    root = tmp_path / "ws"
    root.mkdir()
    home = tmp_path / "home"
    home.mkdir()
    (home / "config.toml").write_text(f'[workspace]\nroots = ["{root.as_posix()}"]\n')
    return {"VYASA_HOME": str(home)}, root


@pytest.mark.parametrize("bad", [0, -1, 3651, True, 1.5, "7", None, [14]])
def test_invalid_days_are_refused(bad):
    with pytest.raises(IndexStoreError) as error:
        workspace_settings.validate_days(bad)
    assert error.value.code == INVALID_INPUT


def test_the_default_listing_and_changing_the_window(env):
    environ, root = env
    assert operations.workspaces(environ)["data"]["workspaces"][0]["activity_days"] == 14        # before any index exists
    got = operations.workspace_set_activity_days(environ, str(root), 30)["data"]
    assert got == {"root": str(root), "activity_days": 30}
    assert operations.workspaces(environ)["data"]["workspaces"][0]["activity_days"] == 30
    operations.workspace_set_activity_days(environ, str(root), 1)
    assert operations.workspaces(environ)["data"]["workspaces"][0]["activity_days"] == 1
    assert operations.capabilities()["data"]["capabilities"]["workspace_settings"] == 1


def test_an_unconfigured_root_or_a_bad_value_changes_nothing(env, tmp_path):
    environ, root = env
    for call in (lambda: operations.workspace_set_activity_days(environ, str(tmp_path / "elsewhere"), 30), lambda: operations.workspace_set_activity_days(environ, str(root), 0)):
        with pytest.raises(IndexStoreError) as error:
            call()
        assert error.value.code == INVALID_INPUT
    assert operations.workspaces(environ)["data"]["workspaces"][0]["activity_days"] == 14


def test_set_activity_auto_clears_the_mark(env):
    environ, root = env
    connection = open_index(index_path(environ))
    store(connection, make_run([seen("a", commit=iso(1))], root=root), owner="t")
    connection.close()
    pid = query.search_projects(open_index(index_path(environ), read_only=True))["data"]["projects"][0]["project_id"]
    operations.set_activity(environ, pid, "inactive")
    assert operations.search_projects(environ)["data"]["projects"][0]["activity"] == "inactive"
    assert operations.set_activity(environ, pid, "auto")["data"]["activity"] == "auto"
    item = operations.search_projects(environ)["data"]["projects"][0]
    assert (item["activity"], item["activity_source"], item["activity_mark"]) == ("active", "evidence", None)
    with pytest.raises(IndexStoreError):
        operations.set_activity(environ, pid, "maybe")


def test_the_command_and_the_action_set_the_window(env):
    import asyncio
    import gc

    from nikhi.adhara_sutra import ApplicationTestClient

    from vyasa.adapters.runtime.app import create_app
    environ, root = env
    out = io.StringIO()
    assert main(["workspace", "set-activity-days", "--root", str(root), "--days", "21"], environ, out, io.StringIO()) == 0
    assert json.loads(out.getvalue())["data"]["activity_days"] == 21

    async def go(payload):
        async with ApplicationTestClient(create_app(environ)) as client:
            return await client.dispatch("workspace.set_activity_days", payload)

    try:
        ok = asyncio.run(go({"root": str(root), "days": 45}))
    finally:
        gc.collect()
    assert ok["success"] and ok["data"]["data"]["activity_days"] == 45
    bad = io.StringIO()
    assert main(["workspace", "set-activity-days", "--root", str(root), "--days", "0"], environ, bad, io.StringIO()) == INDEX
    assert json.loads(bad.getvalue())["error"]["code"] == INVALID_INPUT
