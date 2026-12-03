"""Human-managed, machine-local settings of a configured workspace root, kept in the index database next to the activity marks."""
from __future__ import annotations

import sqlite3

from vyasa.domain.index import INVALID_INPUT, IndexStoreError

DEFAULT_ACTIVITY_DAYS = 14
MIN_DAYS, MAX_DAYS = 1, 3650


def validate_days(days: object) -> int:
    """An integer from 1 to 3650. A boolean, a float, text or anything else is refused."""
    if isinstance(days, bool) or not isinstance(days, int) or not MIN_DAYS <= days <= MAX_DAYS:
        raise IndexStoreError(INVALID_INPUT, f"days must be a whole number from {MIN_DAYS} to {MAX_DAYS}")
    return days


def write_days(connection: sqlite3.Connection, root: str, days: object) -> int:
    value = validate_days(days)
    connection.execute("INSERT INTO workspace_settings (root, activity_days) VALUES (?, ?) ON CONFLICT (root) DO UPDATE SET activity_days = excluded.activity_days",
                       (root, value))
    return value


def read_all(connection: sqlite3.Connection) -> dict[str, int]:
    """Every stored window by root, or none when the index is older than the setting (a read never migrates)."""
    if connection.execute("PRAGMA user_version").fetchone()[0] < 18:
        return {}
    return {root: days for root, days in connection.execute("SELECT root, activity_days FROM workspace_settings")}
