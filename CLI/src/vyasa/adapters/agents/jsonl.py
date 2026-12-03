"""Bounded line-by-line reading of agent logs. The content is untrusted data: parsed, never executed."""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path

MAX_LINE = 8_000_000  # ponytail: a line is read whole before this check; stream by chunks if a log ever needs it


def lines(path: Path) -> Iterator[dict | None]:
    """Each line as an object, or None for a line that is too long, not JSON, or not an object."""
    with path.open("r", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            if len(line) > MAX_LINE:
                yield None
                continue
            try:
                value = json.loads(line)
            except ValueError:
                value = None
            yield value if isinstance(value, dict) else None
