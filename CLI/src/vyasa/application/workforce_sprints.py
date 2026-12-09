"""Local workforce sprints, task estimates/priorities, and read-only timesheet/sprint reports."""
from __future__ import annotations

import sqlite3
import uuid

from vyasa.application import workforce, workforce_planning
from vyasa.application import workforce_files as files
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import MAX_NAME, _text

PARITY_SCHEMA = 24
MAX_GOAL = 500
MAX_DATE = 20


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def ready(connection: sqlite3.Connection | None) -> bool:
    return connection is not None and connection.execute("PRAGMA user_version").fetchone()[0] >= PARITY_SCHEMA


def create_sprint(environ, root: str, connection: sqlite3.Connection, sprint: object) -> dict:
    if not ready(connection):
        raise _bad("the index is not ready for sprints")
    if not isinstance(sprint, dict):
        raise _bad("the sprint must be an object")
    scope_id = files.safe_id(sprint.get("scope_id"))
    if not files.scope_file(environ, root, scope_id).is_file():
        raise _bad("no scope has that id")
    name = _text(sprint.get("name"), "name", MAX_NAME)
    start_date = None if sprint.get("start_date") in (None, "") else _text(sprint.get("start_date"), "start_date", MAX_DATE)
    end_date = None if sprint.get("end_date") in (None, "") else _text(sprint.get("end_date"), "end_date", MAX_DATE)
    goal = _text(sprint.get("goal", ""), "goal", MAX_GOAL, required=False)

    sprint_id = uuid.uuid4().hex
    connection.execute(
        "INSERT INTO workforce_sprints (sprint_id, root, scope_id, name, start_date, end_date, goal, status, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', ?)",
        (sprint_id, str(root), scope_id, name, start_date, end_date, goal, workforce._now()),
    )
    return {"sprint_id": sprint_id, "scope_id": scope_id, "name": name, "status": "planned"}


def list_sprints(connection: sqlite3.Connection | None, root: str, scope_id: object = None) -> list[dict]:
    if not ready(connection):
        return []
    assert connection is not None
    params: list[str] = [str(root)]
    where = "root = ?"
    if scope_id is not None:
        where += " AND scope_id = ?"
        params.append(files.safe_id(scope_id))
    rows = connection.execute(
        f"SELECT sprint_id, scope_id, name, start_date, end_date, goal, status, created_at"
        f" FROM workforce_sprints WHERE {where} ORDER BY created_at, sprint_id",
        tuple(params),
    ).fetchall()
    return [dict(r) for r in rows]


def start_sprint(connection: sqlite3.Connection, root: str, sprint_id: object) -> dict:
    if not ready(connection) or not isinstance(sprint_id, str) or not sprint_id.strip():
        raise _bad("no sprint has that id")
    sid = sprint_id.strip()
    row = connection.execute("SELECT * FROM workforce_sprints WHERE root = ? AND sprint_id = ?", (str(root), sid)).fetchone()
    if row is None:
        raise _bad("no sprint has that id")
    if row["status"] != "planned":
        raise _bad(f"sprint {sid} is {row['status']}, expected planned")
    active = connection.execute(
        "SELECT sprint_id FROM workforce_sprints WHERE root = ? AND scope_id = ? AND status = 'active'",
        (str(root), row["scope_id"]),
    ).fetchone()
    if active is not None:
        raise _bad(f"scope {row['scope_id']} already has an active sprint: {active['sprint_id']}")
    connection.execute("UPDATE workforce_sprints SET status = 'active' WHERE sprint_id = ?", (sid,))
    return {"sprint_id": sid, "status": "active"}


def close_sprint(connection: sqlite3.Connection, root: str, sprint_id: object, carry_to: object = None) -> dict:
    if not ready(connection) or not isinstance(sprint_id, str) or not sprint_id.strip():
        raise _bad("no sprint has that id")
    sid = sprint_id.strip()
    row = connection.execute("SELECT * FROM workforce_sprints WHERE root = ? AND sprint_id = ?", (str(root), sid)).fetchone()
    if row is None:
        raise _bad("no sprint has that id")
    if row["status"] == "closed":
        raise _bad(f"sprint {sid} is already closed")

    target_sprint: str | None = None
    if carry_to not in (None, ""):
        if not isinstance(carry_to, str) or carry_to.strip() == sid:
            raise _bad("carry_to must name a different sprint")
        target = connection.execute(
            "SELECT sprint_id, scope_id, status FROM workforce_sprints WHERE root = ? AND sprint_id = ?",
            (str(root), carry_to.strip()),
        ).fetchone()
        if target is None or target["scope_id"] != row["scope_id"] or target["status"] == "closed":
            raise _bad("carry_to must be an open sprint in the same scope")
        target_sprint = target["sprint_id"]

    moved = connection.execute(
        "UPDATE workforce_tasks SET sprint_id = ? WHERE root = ? AND sprint_id = ? AND status != 'done'",
        (target_sprint, str(root), sid),
    ).rowcount
    connection.execute("UPDATE workforce_sprints SET status = 'closed' WHERE sprint_id = ?", (sid,))
    return {"sprint_id": sid, "status": "closed", "moved": moved}


def plan_task(connection: sqlite3.Connection, root: str, task_id: object, sprint_id: object = None,
              estimate_h: object = None, priority: object = None) -> dict:
    if not ready(connection) or not isinstance(task_id, str) or not task_id.strip():
        raise _bad("no task has that id")
    tid = task_id.strip()
    task = connection.execute("SELECT * FROM workforce_tasks WHERE root = ? AND task_id = ?", (str(root), tid)).fetchone()
    if task is None:
        raise _bad("no task has that id")

    updates: list[str] = []
    params: list[object] = []
    if sprint_id is not None:
        if sprint_id == "":
            updates.append("sprint_id = NULL")
        else:
            if not isinstance(sprint_id, str):
                raise _bad("sprint_id must be text")
            sp = connection.execute(
                "SELECT sprint_id, status FROM workforce_sprints WHERE root = ? AND sprint_id = ?",
                (str(root), sprint_id.strip()),
            ).fetchone()
            if sp is None or sp["status"] == "closed":
                raise _bad("sprint_id must name an open sprint")
            updates.append("sprint_id = ?")
            params.append(sp["sprint_id"])
    if estimate_h is not None:
        if isinstance(estimate_h, bool) or not isinstance(estimate_h, (int, float)) or estimate_h < 0 or estimate_h > 1000:
            raise _bad("estimate_h must be between 0 and 1000")
        updates.append("estimate_h = ?")
        params.append(float(estimate_h))
    if priority is not None:
        if isinstance(priority, bool) or not isinstance(priority, int) or priority < 1 or priority > 5:
            raise _bad("priority must be an integer between 1 and 5")
        updates.append("priority = ?")
        params.append(priority)

    if updates:
        params.append(tid)
        connection.execute(f"UPDATE workforce_tasks SET {', '.join(updates)} WHERE task_id = ?", tuple(params))

    return workforce_planning.get_task(connection, root, tid)


def timesheet_report(connection: sqlite3.Connection | None, root: str, group_by: object = "person",
                     from_date: object = None, to_date: object = None) -> dict:
    if group_by not in ("person", "task", "sprint"):
        raise _bad("group_by must be person, task, or sprint")
    if not ready(connection):
        return {"groups": [], "total_hours": 0.0}
    assert connection is not None

    params: list[object] = [str(root)]
    where = "r.root = ? AND r.state = 'submitted'"
    if from_date:
        where += " AND r.submitted_at >= ?"
        params.append(str(from_date))
    if to_date:
        where += " AND r.submitted_at <= ?"
        params.append(str(to_date) + "T23:59:59Z" if len(str(to_date)) == 10 else str(to_date))

    rows = connection.execute(
        f"SELECT r.employee_id, r.task_id, r.elapsed_ms, r.tokens_in, r.tokens_out, r.tokens,"
        f" t.step_key, t.sprint_id, s.name AS sprint_name"
        f" FROM workforce_runs r"
        f" JOIN workforce_tasks t ON t.task_id = r.task_id"
        f" LEFT JOIN workforce_sprints s ON s.sprint_id = t.sprint_id"
        f" WHERE {where}",
        tuple(params),
    ).fetchall()

    buckets: dict[str, dict] = {}
    for r in rows:
        if group_by == "person":
            key, label = r["employee_id"], r["employee_id"]
        elif group_by == "task":
            key, label = r["task_id"], r["step_key"]
        else:
            key = r["sprint_id"] or "backlog"
            label = r["sprint_name"] or "Backlog"
        entry = buckets.setdefault(key, {
            "key": key, "label": label, "hours": 0.0,
            "tokens_in": 0, "tokens_out": 0, "tokens": 0, "runs": 0,
        })
        if r["elapsed_ms"] is not None:
            entry["hours"] = round(entry["hours"] + (r["elapsed_ms"] / 3_600_000.0), 4)
        entry["tokens_in"] += r["tokens_in"] or 0
        entry["tokens_out"] += r["tokens_out"] or 0
        entry["tokens"] += r["tokens"] or 0
        entry["runs"] += 1

    groups = sorted(buckets.values(), key=lambda g: g["key"])
    total_hours = round(sum(g["hours"] for g in groups), 4)
    return {"groups": groups, "total_hours": total_hours}


def sprint_report(connection: sqlite3.Connection | None, root: str, sprint_id: object) -> dict:
    if not ready(connection) or not isinstance(sprint_id, str) or not sprint_id.strip():
        raise _bad("no sprint has that id")
    assert connection is not None
    sid = sprint_id.strip()
    sp = connection.execute("SELECT * FROM workforce_sprints WHERE root = ? AND sprint_id = ?", (str(root), sid)).fetchone()
    if sp is None:
        raise _bad("no sprint has that id")

    tasks = connection.execute(
        "SELECT task_id, status, estimate_h FROM workforce_tasks WHERE root = ? AND sprint_id = ?",
        (str(root), sid),
    ).fetchall()
    task_ids = [t["task_id"] for t in tasks]
    logged_ms = 0
    tokens = 0
    if task_ids:
        marks = ",".join("?" for _ in task_ids)
        r_row = connection.execute(
            f"SELECT COALESCE(SUM(elapsed_ms), 0), COALESCE(SUM(tokens), 0)"
            f" FROM workforce_runs WHERE state = 'submitted' AND task_id IN ({marks})",
            tuple(task_ids),
        ).fetchone()
        logged_ms = r_row[0] or 0
        tokens = r_row[1] or 0

    return {
        "sprint_id": sid,
        "name": sp["name"],
        "status": sp["status"],
        "tasks_total": len(tasks),
        "tasks_done": sum(1 for t in tasks if t["status"] == "done"),
        "estimate_h": round(sum(t["estimate_h"] or 0.0 for t in tasks), 2),
        "logged_hours": round(logged_ms / 3_600_000.0, 4),
        "tokens": tokens,
    }
