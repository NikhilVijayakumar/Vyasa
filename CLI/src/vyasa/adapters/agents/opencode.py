"""OpenCode: ``opencode.db`` (SQLite), opened read-only. One record per assistant message that carries ``tokens``."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from vyasa.domain.usage import Record, count


def sources(database: Path) -> list[Path]:
    return [database] if database.is_file() else []


def read(path: Path) -> tuple[list[Record], int]:
    records: list[Record] = []
    skipped = 0
    try:
        connection = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
        try:
            rows = connection.execute("SELECT id, session_id, data FROM message").fetchall()
        finally:
            connection.close()
    except sqlite3.Error:
        return [], 1
    for message_id, session, raw in rows:
        try:
            data = json.loads(raw)
        except (TypeError, ValueError):
            skipped += 1
            continue
        if not isinstance(data, dict) or data.get("role") != "assistant" or not isinstance(data.get("tokens"), dict):
            continue
        tokens = data["tokens"]
        cache = tokens.get("cache") if isinstance(tokens.get("cache"), dict) else {}
        values = [count(tokens.get("input", 0)), count(tokens.get("output", 0)), count(tokens.get("reasoning", 0)),
                  count(cache.get("read", 0)), count(cache.get("write", 0))]
        created = (data.get("time") or {}).get("created") if isinstance(data.get("time"), dict) else None
        if None in values or isinstance(created, bool) or not isinstance(created, (int, float)):
            skipped += 1
            continue
        if not any(values):
            continue
        when = datetime.fromtimestamp(created / 1000, timezone.utc)
        cost = data.get("cost")
        cost = float(cost) if isinstance(cost, (int, float)) and not isinstance(cost, bool) and cost >= 0 else None
        folder = (data.get("path") or {}).get("cwd") if isinstance(data.get("path"), dict) else ""
        records.append(Record("opencode", str(session), when.strftime("%Y-%m-%d"), when.strftime("%Y-%m-%dT%H:%M:%SZ"),
                              str(data.get("modelID") or ""), str(folder or ""), values[0], values[1] + values[2],
                              cache_read=values[3], cache_write=values[4], reasoning=values[2], cost=cost,
                              key=f"opencode|{message_id}"))
    return records, skipped
