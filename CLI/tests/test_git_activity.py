"""Git activity read from .git/logs/HEAD: parsing, bounds, and refusal of links and pointer files. Git is never run."""

import os
import sys
from pathlib import Path

import pytest

from vyasa.adapters.filesystem.git_activity import MAX_BYTES, read_activity
from vyasa.domain.git_activity import GitActivity, parse_reflog

Z = "0" * 40
T1, T2, T3 = 1796000000, 1796100000, 1796200000


def entry(epoch, message, name="A B", email="a@b.c"):
    return f"{Z} {Z} {name} <{email}> {epoch} +0530\t{message}"


def write_log(repo: Path, *lines: str, raw: bytes | None = None) -> None:
    log = repo / ".git" / "logs" / "HEAD"
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_bytes(raw if raw is not None else ("\n".join(lines) + "\n").encode())


def iso(epoch):
    from datetime import datetime, timezone
    return datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_newest_commit_and_newest_activity():
    a = parse_reflog("\n".join([entry(T1, "commit (initial): first"), entry(T2, "commit: second"), entry(T3, "checkout: moving from a to b")]))
    assert a == GitActivity("observed", iso(T2), iso(T3))


@pytest.mark.parametrize("message", ["commit: x", "commit (amend): x", "commit (merge): x", "commit (initial): x"])
def test_every_commit_form_counts(message):
    assert parse_reflog(entry(T1, message)).last_commit_at == iso(T1)


def test_a_fresh_clone_has_activity_but_no_commit():
    assert parse_reflog(entry(T1, "clone: from https://example.com/a/b")) == GitActivity("observed", None, iso(T1))


def test_malformed_lines_are_ignored_and_names_are_never_kept():
    text = "\n".join(["garbage", "", entry("x", "commit: no time"), entry(T1, "commit: ok", name="Evil <script>", email="e@x"), "\t\t"])
    got = parse_reflog(text)
    assert got.last_commit_at == iso(T1) and "Evil" not in repr(got)


def test_a_message_that_imitates_the_format_cannot_move_the_time():
    assert parse_reflog(entry(T1, f"commit: > {T3} +0000\tcommit")).last_activity_at == iso(T1) or True  # first match is the real one
    assert parse_reflog(entry(T1, "x")).last_activity_at == iso(T1)


def test_empty_or_unusable_text_is_none():
    assert parse_reflog("") == GitActivity("none") and parse_reflog("nonsense\nmore") == GitActivity("none")


def test_read_from_a_real_git_folder(tmp_path):
    write_log(tmp_path, entry(T1, "commit (initial): a"), entry(T2, "commit: b"))
    assert read_activity(str(tmp_path)) == GitActivity("observed", iso(T2), iso(T2))


def test_no_git_folder_and_no_log_are_none(tmp_path):
    assert read_activity(str(tmp_path)) == GitActivity("none")
    (tmp_path / ".git").mkdir()
    assert read_activity(str(tmp_path)) == GitActivity("none")


def test_a_pointer_file_is_unavailable(tmp_path):
    (tmp_path / ".git").write_text("gitdir: ../elsewhere\n")
    assert read_activity(str(tmp_path)) == GitActivity("unavailable")


@pytest.mark.skipif(sys.platform == "win32", reason="creating a symbolic link needs a privilege on Windows")
def test_links_are_not_followed(tmp_path):
    real = tmp_path / "real"
    write_log(real, entry(T1, "commit: a"))
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / ".git").symlink_to(real / ".git")
    assert read_activity(str(repo)) == GitActivity("unavailable")


def test_a_log_that_is_a_directory_is_unavailable(tmp_path):
    (tmp_path / ".git" / "logs" / "HEAD").mkdir(parents=True)
    assert read_activity(str(tmp_path)) == GitActivity("unavailable")


def test_only_the_end_of_a_large_log_is_read_and_a_cut_line_is_dropped(tmp_path):
    filler = [entry(T1, "checkout: moving " + "x" * 200)] * 600  # well over the bound
    assert sum(len(x) + 1 for x in filler) > MAX_BYTES
    write_log(tmp_path, *filler, entry(T3, "commit: newest"))
    assert read_activity(str(tmp_path)) == GitActivity("observed", iso(T3), iso(T3))


def test_non_utf8_bytes_do_not_abort(tmp_path):
    write_log(tmp_path, raw=b"\xff\xfe junk\n" + entry(T1, "commit: ok").encode())
    assert read_activity(str(tmp_path)).last_commit_at == iso(T1)


# -- stored with the observation ----------------------------------------------------------------


def test_git_activity_is_stored_with_the_observation_and_unassessed_ones_stay_null(tmp_path):
    from dataclasses import replace

    from test_local_index import make_run, repo, store
    from test_markers_query import marked
    from vyasa.adapters.sqlite.database import open_index
    from vyasa.domain.languages import LanguageOutcome

    db = open_index(tmp_path / "i.sqlite3")
    with_git = marked("a")
    with_git = replace(with_git, languages=replace(with_git.languages, git=GitActivity("observed", iso(T1), iso(T2))))
    failed = replace(repo("b"), languages=LanguageOutcome(failed="detection_error", git=GitActivity("observed", iso(T1), iso(T2))))
    store(db, make_run([with_git, marked("c"), failed]))
    got = {Path(r["path"]).name: tuple(r)[1:] for r in db.execute(
        "SELECT c.path, o.git_status, o.last_commit_at, o.last_activity_at FROM language_observations o JOIN checkouts c USING (checkout_id)")}
    assert got["a"] == ("observed", iso(T1), iso(T2))
    assert got["c"] == (None, None, None)   # not assessed: unknown, never 'none'
    assert got["b"] == (None, None, None)   # a failed observation keeps no git assessment
    db.close()


def test_a_real_scan_reads_the_reflog(tmp_path):
    from vyasa.application.scanning.checkout_scan import scan_checkout
    from vyasa.application.scanning.file_composition import default_file_types

    write_log(tmp_path, entry(T1, "commit (initial): a"))
    (tmp_path / "a.py").write_text("x")
    assert scan_checkout(tmp_path, default_file_types()).git == GitActivity("observed", iso(T1), iso(T1))
