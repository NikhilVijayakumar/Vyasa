"""The human-written profile of a workspace root: its focus, what to look at and why, and the agents it needs. Kept in the index database."""
from __future__ import annotations

import json
import re
import sqlite3

from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.rules import sanitize_text

SCHEMA = 20
MAX_FOCUS, MAX_LOOK_FOR, MAX_AGENTS = 1000, 2000, 8
AGENT = re.compile(r"^[a-z0-9_-]{1,40}$")
EMPTY = {"focus": "", "look_for": "", "agents": []}


def _text(value: object, name: str, limit: int) -> str:
    if not isinstance(value, str):
        raise IndexStoreError(INVALID_INPUT, f"{name} must be text")
    value = sanitize_text(value)
    if len(value) > limit:
        raise IndexStoreError(INVALID_INPUT, f"{name} has at most {limit} characters")
    return value


def validate(focus: object, look_for: object, agents: object) -> dict:
    if not isinstance(agents, list) or len(agents) > MAX_AGENTS or not all(isinstance(a, str) and AGENT.match(a) for a in agents):
        raise IndexStoreError(INVALID_INPUT, f"agents must be a list of at most {MAX_AGENTS} agent names")
    return {"focus": _text(focus, "focus", MAX_FOCUS), "look_for": _text(look_for, "look_for", MAX_LOOK_FOR), "agents": list(dict.fromkeys(agents))}


def write(connection: sqlite3.Connection, root: str, profile: dict) -> dict:
    connection.execute("INSERT INTO workspace_profiles (root, focus, look_for, agents) VALUES (?, ?, ?, ?) "
                       "ON CONFLICT (root) DO UPDATE SET focus = excluded.focus, look_for = excluded.look_for, agents = excluded.agents",
                       (root, profile["focus"], profile["look_for"], json.dumps(profile["agents"])))
    return profile


def _row(row: sqlite3.Row) -> dict:
    return {"focus": row["focus"], "look_for": row["look_for"], "agents": json.loads(row["agents"])}


def read_all(connection: sqlite3.Connection) -> dict[str, dict]:
    """Every stored profile by root, or none when the index is older than profiles (a read never migrates)."""
    if connection.execute("PRAGMA user_version").fetchone()[0] < SCHEMA:
        return {}
    return {r["root"]: _row(r) for r in connection.execute("SELECT * FROM workspace_profiles")}


def read_one(connection: sqlite3.Connection, root: str) -> dict:
    return read_all(connection).get(str(root), dict(EMPTY))
