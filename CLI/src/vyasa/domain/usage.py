"""Token usage of one model call, normalized across agents, and its per-day aggregation.

Normalized meaning: input excludes cached input; cache read and write are separate; output includes reasoning.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

AGENTS = ("claude", "codex", "opencode")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


@dataclass(frozen=True)
class Record:
    agent: str
    session: str
    day: str
    ts: str
    model: str
    folder: str
    input: int
    output: int
    cache_read: int = 0
    cache_write: int = 0
    reasoning: int = 0
    cost: float | None = None
    key: str | None = None  # identifies a call an agent may log in several files


def count(value: object) -> int | None:
    """A non-negative integer count, or None when the value is not one (bool is not a count)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0 or value != int(value):
        return None
    return int(value)


def aggregate(records: list[Record]) -> list[dict]:
    """One row per session, day, model and folder."""
    rows: dict[tuple, dict] = {}
    for r in records:
        row = rows.setdefault((r.agent, r.session, r.day, r.model, r.folder), dict(
            agent=r.agent, session=r.session, day=r.day, model=r.model, folder=r.folder, input=0, output=0, cache_read=0,
            cache_write=0, reasoning=0, calls=0, cost=None, last_ts=r.ts))
        for name in ("input", "output", "cache_read", "cache_write", "reasoning"):
            row[name] += getattr(r, name)
        row["calls"] += 1
        if r.cost is not None:
            row["cost"] = (row["cost"] or 0.0) + r.cost
        row["last_ts"] = max(row["last_ts"], r.ts)
    return list(rows.values())
