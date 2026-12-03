"""Usage tables: replace one source's facts, attribute folders to checkouts, and group facts. Fixed SQL, bound values."""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

from vyasa.adapters.sqlite.projects import path_key
from vyasa.domain.usage import Record, aggregate

GROUPS = {
    "project": "COALESCE(f.project_id, 'unmapped')",
    "workspace": "COALESCE(f.root, 'unmapped')",
    "agent": "f.agent",
    "model": "CASE WHEN f.model = '' THEN 'unknown' ELSE f.model END",
    "day": "f.day",
}


def source_state(connection: sqlite3.Connection, agent: str, source: str) -> tuple[int, int] | None:
    row = connection.execute("SELECT size, mtime_ns FROM usage_sources WHERE agent = ? AND source = ?", (agent, source)).fetchone()
    return (row["size"], row["mtime_ns"]) if row else None


def replace_source(connection: sqlite3.Connection, agent: str, source: str, records: list[Record], skipped: int,
                   size: int, mtime_ns: int, now: str) -> int:
    """Store one source atomically. A call another source already owns is not counted again. Returns records kept."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        connection.execute("DELETE FROM usage_facts WHERE agent = ? AND source = ?", (agent, source))
        connection.execute("DELETE FROM usage_calls WHERE agent = ? AND source = ?", (agent, source))
        kept = []
        for r in records:
            if r.key is not None:
                added = connection.execute("INSERT OR IGNORE INTO usage_calls (agent, call_key, source) VALUES (?, ?, ?)",
                                           (agent, r.key, source)).rowcount
                if not added:
                    continue
            kept.append(r)
        for row in aggregate(kept):
            connection.execute(
                "INSERT INTO usage_facts (agent, source, session_id, day, model, folder_key, input_tokens, output_tokens,"
                " cache_read_tokens, cache_write_tokens, reasoning_tokens, calls, reported_cost, last_ts)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (agent, source, row["session"], row["day"], row["model"], _key(row["folder"]), row["input"], row["output"],
                 row["cache_read"], row["cache_write"], row["reasoning"], row["calls"], row["cost"], row["last_ts"]))
        connection.execute(
            "INSERT OR REPLACE INTO usage_sources (agent, source, size, mtime_ns, read_at, records_read, records_skipped)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)", (agent, source, size, mtime_ns, now, len(kept), skipped))
        connection.execute("COMMIT")
    except BaseException:
        connection.execute("ROLLBACK")
        raise
    return len(kept)


def _key(folder: str) -> str:
    return path_key(Path(folder)) if folder else ""


def attribute(connection: sqlite3.Connection) -> None:
    """Match every session folder to the checkout whose folder is the same or the nearest ancestor."""
    checkouts = sorted(((r["path_key"], r["project_id"], r["root"]) for r in connection.execute(
        "SELECT path_key, project_id, root FROM checkouts WHERE state = 'active'")), key=lambda c: -len(c[0]))
    connection.execute("BEGIN IMMEDIATE")
    try:
        for (folder,) in connection.execute("SELECT DISTINCT folder_key FROM usage_facts").fetchall():
            hit = next((c for c in checkouts if folder and (folder == c[0] or folder.startswith(c[0].rstrip(os.sep) + os.sep))), None)
            connection.execute("UPDATE usage_facts SET project_id = ?, root = ? WHERE folder_key = ?",
                               (hit[1], hit[2], folder) if hit else (None, None, folder))
        connection.execute("COMMIT")
    except BaseException:
        connection.execute("ROLLBACK")
        raise


def set_refreshed(connection: sqlite3.Connection, now: str) -> None:
    connection.execute("INSERT OR REPLACE INTO usage_state (id, refreshed_at) VALUES (1, ?)", (now,))


def refreshed_at(connection: sqlite3.Connection) -> str | None:
    row = connection.execute("SELECT refreshed_at FROM usage_state WHERE id = 1").fetchone()
    return row["refreshed_at"] if row else None


def grouped(connection: sqlite3.Connection, group_by: str, where: list[str], args: list) -> list[sqlite3.Row]:
    """Per group, agent and model. Tokens of calls with a recorded cost are split from those still to be priced."""
    expression = GROUPS[group_by]
    unpriced = "f.reported_cost IS NULL"
    return connection.execute(
        f"SELECT {expression} AS key, f.agent AS agent, f.model AS model, MAX(f.last_ts) AS last_used,"
        " SUM(f.input_tokens) AS input, SUM(f.output_tokens) AS output, SUM(f.cache_read_tokens) AS cache_read,"
        " SUM(f.cache_write_tokens) AS cache_write, SUM(f.reported_cost) AS reported,"
        f" SUM(CASE WHEN {unpriced} THEN f.input_tokens ELSE 0 END) AS p_input,"
        f" SUM(CASE WHEN {unpriced} THEN f.output_tokens ELSE 0 END) AS p_output,"
        f" SUM(CASE WHEN {unpriced} THEN f.cache_read_tokens ELSE 0 END) AS p_cache_read,"
        f" SUM(CASE WHEN {unpriced} THEN f.cache_write_tokens ELSE 0 END) AS p_cache_write"
        f" FROM usage_facts f WHERE {' AND '.join(where)} GROUP BY {expression}, f.agent, f.model", args).fetchall()


def session_counts(connection: sqlite3.Connection, group_by: str, where: list[str], args: list) -> dict[str, int]:
    expression = GROUPS[group_by]
    return {r["key"]: r["n"] for r in connection.execute(
        f"SELECT {expression} AS key, COUNT(DISTINCT f.agent || '|' || f.session_id) AS n FROM usage_facts f"
        f" WHERE {' AND '.join(where)} GROUP BY {expression}", args)}
