"""Agent token usage: refresh from local logs, then answer from the index. Cost is an estimate."""

from __future__ import annotations

import base64
import binascii
import json
import re
import sqlite3
from collections.abc import Callable, Mapping
from datetime import datetime, timezone
from functools import lru_cache
from importlib import resources
from pathlib import Path

from vyasa.adapters.agents import claude, codex, opencode
from vyasa.adapters.sqlite import usage as store
from vyasa.application import query as queries
from vyasa.domain.index import INVALID_CURSOR, INVALID_INPUT, IndexStoreError

COST_NOTE = "Cost is an estimate from recorded or approximate prices, not billing."
DEFAULT_LIMIT, MAX_LIMIT = 50, 200
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PROJECT_FILTERS = ("query", "state", "provider", "identity_status", "language", "language_status", "documentation_only",
                   "has_code", "has_documentation", "marker", "marker_state", "technology", "activity")
QUERY_FIELDS = ("group_by", "from", "to", "agent", "workspace", "project_id", "limit", "cursor") + PROJECT_FILTERS
READERS = {"claude": claude, "codex": codex, "opencode": opencode}


def locations(environ: Mapping[str, str]) -> dict[str, Path]:
    home = Path.home()
    return {
        "claude": Path(environ.get("VYASA_CLAUDE_DIR") or home / ".claude" / "projects"),
        "codex": Path(environ.get("VYASA_CODEX_DIR") or home / ".codex" / "sessions"),
        "opencode": Path(environ.get("VYASA_OPENCODE_DB") or home / ".local" / "share" / "opencode" / "opencode.db"),
    }


@lru_cache(maxsize=1)
def pricing() -> tuple[tuple[str, dict], ...]:
    data = json.loads(resources.files("vyasa").joinpath("data/pricing.json").read_text(encoding="utf-8"))
    return tuple(sorted(((m["prefix"], m) for m in data["models"]), key=lambda x: -len(x[0])))


def price(model: str, input: int, output: int, cache_read: int, cache_write: int) -> float | None:
    """Estimated dollars, or None when the model is not in the table."""
    for prefix, p in pricing():
        if model.startswith(prefix):
            return (input * p["input"] + output * p["output"] + cache_read * p["cache_read"] + cache_write * p["cache_write"]) / 1e6
    return None


def refresh(connection: sqlite3.Connection, environ: Mapping[str, str], now: Callable[[], datetime] | None = None) -> dict:
    stamp = (now or (lambda: datetime.now(timezone.utc)))().isoformat()
    agents = []
    for agent, place in locations(environ).items():
        reader = READERS[agent]
        found = reader.sources(place)
        report = {"agent": agent, "status": "unavailable" if not place.exists() else "no_data", "sources_read": 0,
                  "sources_unchanged": 0, "records_read": 0, "records_skipped": 0}
        for path in found:
            try:
                info = path.stat()
                state = store.source_state(connection, agent, str(path))
                if state == (info.st_size, info.st_mtime_ns):
                    report["sources_unchanged"] += 1
                    continue
                records, skipped = reader.read(path)
            except OSError:  # unreadable or vanished: skipped, never an error that could carry a path
                report["records_skipped"] += 1
                continue
            report["records_read"] += store.replace_source(connection, agent, str(path), records, skipped, info.st_size,
                                                           info.st_mtime_ns, stamp)
            report["records_skipped"] += skipped
            report["sources_read"] += 1
        if connection.execute("SELECT 1 FROM usage_facts WHERE agent = ? LIMIT 1", (agent,)).fetchone():
            report["status"] = "ok"
        agents.append(report)
    store.attribute(connection)
    store.set_refreshed(connection, stamp)
    return {"schema_version": queries.SCHEMA_VERSION, "data": {"agents": agents, "refreshed_at": stamp}}


def _where(f: dict, project_ids: list[str] | None) -> tuple[list[str], list]:
    where, args = ["1 = 1"], []
    if f.get("from"):
        where.append("f.day >= ?"); args.append(f["from"])
    if f.get("to"):
        where.append("f.day <= ?"); args.append(f["to"])
    if f.get("agent"):
        where.append("f.agent = ?"); args.append(f["agent"])
    if f.get("workspace"):
        where.append("f.root = ?"); args.append(f["workspace"])
    if f.get("project_id"):
        where.append("f.project_id = ?"); args.append(f["project_id"])
    if project_ids is not None:
        where.append(f"f.project_id IN ({', '.join('?' * len(project_ids)) or 'NULL'})"); args += project_ids
    return where, args


def _projects_matching(connection: sqlite3.Connection, filters: dict) -> list[str]:
    # ponytail: reuses project.search by paging it; a shared id subquery would avoid the pages if portfolios get very large
    ids, cursor = [], None
    while True:
        page = queries.search_projects(connection, cursor=cursor, limit=queries.MAX_LIMIT, **filters)["data"]
        ids += [p["project_id"] for p in page["projects"]]
        cursor = page["page"]["next_cursor"]
        if not cursor:
            return ids


def _totals(rows: list[sqlite3.Row]) -> dict:
    t = {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "est_cost": None, "unpriced_tokens": 0, "last_used": ""}
    for r in rows:
        for n in ("input", "output", "cache_read", "cache_write"):
            t[n] += r[n]
        t["last_used"] = max(t["last_used"], r["last_used"])
        cost = price(r["model"], r["p_input"], r["p_output"], r["p_cache_read"], r["p_cache_write"])
        if cost is None:
            t["unpriced_tokens"] += r["p_input"] + r["p_output"] + r["p_cache_read"] + r["p_cache_write"]
        if cost is not None or r["reported"] is not None:
            t["est_cost"] = (t["est_cost"] or 0.0) + (cost or 0.0) + (r["reported"] or 0.0)
    t["total"] = t["input"] + t["output"] + t["cache_read"] + t["cache_write"]
    if t["est_cost"] is not None:
        t["est_cost"] = round(t["est_cost"], 4)
    return t


def _check(value: object, name: str, allowed: tuple | None = None) -> None:
    if not isinstance(value, str) or (allowed and value not in allowed) or (not allowed and not DAY.match(value)):
        raise IndexStoreError(INVALID_INPUT, f"{name} is not valid")


def _migrated(connection: sqlite3.Connection) -> bool:
    """A read never migrates the index: before the first refresh the usage tables may not exist yet, which reads as no usage."""
    return connection.execute("PRAGMA user_version").fetchone()[0] >= 14


def query(connection: sqlite3.Connection, *, group_by: object = None, limit: object = DEFAULT_LIMIT, cursor: object = None,
          **filters: object) -> dict:
    if group_by not in store.GROUPS:
        raise IndexStoreError(INVALID_INPUT, "group_by must be one of: " + ", ".join(store.GROUPS))
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= MAX_LIMIT:
        raise IndexStoreError(INVALID_INPUT, f"limit must be an integer from 1 to {MAX_LIMIT}")
    for name in ("from", "to"):
        if filters.get(name) is not None:
            _check(filters[name], name)
            try:
                datetime.strptime(filters[name], "%Y-%m-%d")
            except ValueError:
                raise IndexStoreError(INVALID_INPUT, f"{name} is not a date") from None
    if filters.get("agent") is not None:
        _check(filters["agent"], "agent", tuple(READERS))
    for name in ("workspace", "project_id"):
        if filters.get(name) is not None and (not isinstance(filters[name], str) or not filters[name]):
            raise IndexStoreError(INVALID_INPUT, f"{name} must be a non-empty string")
    offset = 0
    if cursor is not None:
        try:
            offset = int(json.loads(base64.urlsafe_b64decode(str(cursor).encode()))["o"])
            if offset < 0:
                raise ValueError()
        except (ValueError, TypeError, KeyError, binascii.Error):
            raise IndexStoreError(INVALID_CURSOR, "the cursor is not valid")
    if not _migrated(connection):
        return {"schema_version": queries.SCHEMA_VERSION, "data": {"groups": [], "page": {"limit": limit, "next_cursor": None, "has_more": False},
                                                                  "refreshed_at": None, "cost_note": COST_NOTE}}
    project_filters = {k: v for k, v in filters.items() if k in PROJECT_FILTERS and v is not None}
    ids = _projects_matching(connection, project_filters) if project_filters else None
    where, args = _where({k: v for k, v in filters.items() if v is not None}, ids)
    by_key: dict[str, list] = {}
    for row in store.grouped(connection, group_by, where, args):
        by_key.setdefault(row["key"], []).append(row)
    counts = store.session_counts(connection, group_by, where, args)
    names = {r["project_id"]: r["display_name"] for r in connection.execute("SELECT project_id, display_name FROM projects")}
    groups = []
    for key, rows in by_key.items():
        group = {"key": key, "label": names.get(key, key) if group_by == "project" else key, **_totals(rows),
                 "sessions": counts.get(key, 0)}
        if group_by == "project":
            group["project_id"] = None if key == "unmapped" else key
        groups.append(group)
    groups.sort(key=lambda g: (-g["total"], g["key"]))
    page = groups[offset:offset + limit]
    more = offset + limit < len(groups)
    next_cursor = base64.urlsafe_b64encode(json.dumps({"o": offset + limit}).encode()).decode() if more else None
    return {"schema_version": queries.SCHEMA_VERSION, "data": {
        "groups": page, "page": {"limit": limit, "next_cursor": next_cursor, "has_more": more},
        "refreshed_at": store.refreshed_at(connection), "cost_note": COST_NOTE}}


def summary(connection: sqlite3.Connection) -> dict:
    if not _migrated(connection):
        zero = {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "est_cost": None, "unpriced_tokens": 0, "total": 0, "sessions": 0}
        return {"schema_version": queries.SCHEMA_VERSION, "data": {"totals": zero, "agents": [
            {"agent": a, "status": "unavailable", "first_day": None, "last_day": None} for a in READERS], "refreshed_at": None, "cost_note": COST_NOTE}}
    rows = store.grouped(connection, "agent", ["1 = 1"], [])
    totals = _totals(rows)
    totals["sessions"] = connection.execute("SELECT COUNT(DISTINCT agent || '|' || session_id) FROM usage_facts").fetchone()[0]
    totals.pop("last_used")
    agents = []
    for agent in READERS:
        row = connection.execute("SELECT MIN(day) AS first, MAX(day) AS last FROM usage_facts WHERE agent = ?", (agent,)).fetchone()
        seen = connection.execute("SELECT 1 FROM usage_sources WHERE agent = ? LIMIT 1", (agent,)).fetchone()
        agents.append({"agent": agent, "status": "ok" if row["first"] else ("no_data" if seen else "unavailable"),
                       "first_day": row["first"], "last_day": row["last"]})
    return {"schema_version": queries.SCHEMA_VERSION, "data": {
        "totals": totals, "agents": agents, "refreshed_at": store.refreshed_at(connection), "cost_note": COST_NOTE}}
