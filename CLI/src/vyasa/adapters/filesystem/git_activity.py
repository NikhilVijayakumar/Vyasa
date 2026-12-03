"""Read a checkout's Git activity from ``.git/logs/HEAD`` as text: bounded, never through a link, never by running Git."""

from __future__ import annotations

import os

from vyasa.domain.git_activity import NONE, UNAVAILABLE, GitActivity, parse_reflog

MAX_BYTES = 65536  # only the end of the file is read: the newest entries are last


def _is_link(path: str) -> bool:
    return os.path.islink(path) or os.path.isjunction(path)


def read_activity(directory: str) -> GitActivity:
    """A real ``.git`` directory and a regular ``logs/HEAD`` file are read; a link, a pointer file or an unreadable log is unavailable."""
    git = os.path.join(directory, ".git")
    if not os.path.lexists(git):
        return GitActivity(NONE)
    if _is_link(git) or not os.path.isdir(git):
        return GitActivity(UNAVAILABLE)
    logs = os.path.join(git, "logs")
    log = os.path.join(logs, "HEAD")
    if not os.path.lexists(log):
        return GitActivity(NONE)
    if _is_link(logs) or _is_link(log) or not os.path.isfile(log):
        return GitActivity(UNAVAILABLE)
    try:
        with open(log, "rb") as handle:
            size = handle.seek(0, os.SEEK_END)
            handle.seek(max(0, size - MAX_BYTES))
            data = handle.read(MAX_BYTES + 1)
            partial = size > MAX_BYTES
    except OSError:
        return GitActivity(UNAVAILABLE)
    text = data.decode("utf-8", errors="replace")
    if partial:
        text = text.split("\n", 1)[-1]  # the first line may be cut in half
    return parse_reflog(text)
