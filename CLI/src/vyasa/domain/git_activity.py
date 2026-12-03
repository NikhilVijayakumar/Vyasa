"""Git activity of a checkout: the last commit and the last change of HEAD, from the repository's own reflog text.

Only timestamps and the leading word of a message are used. Names, e-mail addresses and messages are never kept.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timezone

OBSERVED, NONE, UNAVAILABLE = "observed", "none", "unavailable"
# "<old> <new> <name> <<email>> <epoch> <+hhmm>\t<message>": the time is the number right before the zone, after the e-mail.
ENTRY = re.compile(r"> (\d{1,12}) [+-]\d{4}\t(\S*)")


@dataclass(frozen=True)
class GitActivity:
    """``status`` is observed (at least one entry), none (no usable reflog) or unavailable (could not be read)."""

    status: str
    last_commit_at: str | None = None
    last_activity_at: str | None = None


def _iso(epoch: int) -> str:
    return datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_reflog(text: str) -> GitActivity:
    """The newest commit entry (message begins with ``commit``) and the newest entry of any kind. Malformed lines are ignored."""
    commit = activity = None
    for line in text.splitlines():
        found = ENTRY.search(line)
        if not found:
            continue
        when = int(found.group(1))
        activity = when if activity is None else max(activity, when)
        if found.group(2).startswith("commit"):
            commit = when if commit is None else max(commit, when)
    if activity is None:
        return GitActivity(NONE)
    return GitActivity(OBSERVED, None if commit is None else _iso(commit), _iso(activity))
