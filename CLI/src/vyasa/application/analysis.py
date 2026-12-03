"""Analysis facts: one flat row per project, built only from the index. A fact that is not known is None, never a guess."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from datetime import datetime

from vyasa.application.query import (
    SCHEMA_VERSION,
    _decode,
    _encode,
    _envelope,
    _utc_now,
    project_filter,
)
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.markers import MARKER_SINCE, MARKERS

DEFAULT_LIMIT, MAX_LIMIT = 200, 500
FILTERS = ("query", "state", "provider", "identity_status", "language", "language_status", "documentation_only", "has_code",
           "has_documentation", "marker", "marker_state", "technology", "workspace", "activity")


def split_identity(identity: str | None) -> tuple[str | None, str | None]:
    """Organization and repository name from a credential-free identity ``host/owner/name``: the name is the last segment."""
    if not identity or "/" not in identity:
        return None, None
    segments = [s for s in identity.split("/", 1)[1].split("/") if s]
    if not segments:
        return None, None
    return ("/".join(segments[:-1]) or None), segments[-1]


def _counts(row: sqlite3.Row | None) -> dict:
    if row is None or row["observation_id"] is None:
        return {"code": None, "documentation": None, "other": None, "status": "unknown"}
    if row["ostatus"] == "failed":
        return {"code": None, "documentation": None, "other": None, "status": "failed"}
    if row["code_files"] is None:  # observed before counts existed
        return {"code": None, "documentation": None, "other": None, "status": "unknown"}
    return {"code": row["code_files"], "documentation": row["documentation_files"], "other": row["other_files"], "status": row["ostatus"]}


def _markers(row: sqlite3.Row, detected: set[str]) -> dict:
    """True when detected; False only after a complete observation assessed under rules that knew the marker; otherwise None."""
    if row["observation_id"] is None:
        return {m: None for m in MARKERS}
    assessed = row["ostatus"] == "complete" and row["markers_version"] is not None
    return {m: True if m in detected else (False if assessed and row["markers_version"] >= MARKER_SINCE.get(m, 1) else None) for m in MARKERS}


def _grouped(connection: sqlite3.Connection, sql: str, ids: list[int]) -> dict[int, list[str]]:
    out: dict[int, list[str]] = {}
    if ids:
        for observation, value in connection.execute(sql.format(", ".join("?" * len(ids))), ids):
            out.setdefault(observation, []).append(value)
    return out


def _primary(connection: sqlite3.Connection, ids: list[int]) -> dict[int, str]:
    """The language with the most detected files per observation, ties broken by name."""
    best: dict[int, tuple[int, str]] = {}
    if ids:
        for observation, label, files in connection.execute(
                f"SELECT observation_id, label, files FROM checkout_languages WHERE status = 'files_detected' AND observation_id IN ({', '.join('?' * len(ids))})", ids):
            if observation not in best or (-files, label) < (-best[observation][0], best[observation][1]):
                best[observation] = (files, label)
    return {o: label for o, (_, label) in best.items()}


def _components(connection: sqlite3.Connection, ids: list[int]) -> dict[int, list[dict]]:
    """The folders holding a read manifest, with their ecosystems: root manifests (folder ``.``) and component manifests."""
    found: dict[int, dict[str, set[str]]] = {}
    if not ids:
        return {}
    marks = ", ".join("?" * len(ids))
    sources = [f"SELECT observation_id, path, ecosystem FROM checkout_manifests WHERE status = 'parsed' AND observation_id IN ({marks})"]
    if connection.execute("PRAGMA user_version").fetchone()[0] >= 17:
        sources.append(f"SELECT observation_id, path, ecosystem FROM checkout_components WHERE status = 'parsed' AND observation_id IN ({marks})")
    for sql in sources:
        for observation, path, ecosystem in connection.execute(sql, ids):
            folder = path.rpartition("/")[0] or "."
            found.setdefault(observation, {}).setdefault(folder, set()).add(ecosystem)
    techs: dict[int, dict[str, set[str]]] = {}
    for observation, key, manifests in connection.execute(f"SELECT observation_id, key, manifests FROM checkout_technologies WHERE observation_id IN ({marks})", ids):
        try:
            paths = json.loads(manifests)
        except ValueError:
            paths = []
        for path in paths if isinstance(paths, list) else []:
            if isinstance(path, str):
                techs.setdefault(observation, {}).setdefault(path.rpartition("/")[0] or ".", set()).add(key)
    for observation, by_folder in techs.items():
        for folder in by_folder:
            found.setdefault(observation, {}).setdefault(folder, set())
    return {o: [{"path": p, "ecosystems": sorted(e), "technologies": sorted(techs.get(o, {}).get(p, ()))} for p, e in sorted(folders.items())][:20] for o, folders in found.items()}


def repo_components(connection: sqlite3.Connection, project_id: object) -> list[dict]:
    """The components of one project's primary checkout (folder, ecosystems, technologies) from its latest observation; empty when unknown."""
    row = connection.execute(
        "SELECT (SELECT MAX(observation_id) FROM language_observations WHERE checkout_id = c.checkout_id) AS observation"
        " FROM checkouts c WHERE c.project_id = ? AND c.state = 'active' ORDER BY c.path_key LIMIT 1", (project_id,)).fetchone()
    return _components(connection, [row["observation"]]).get(row["observation"], []) if row and row["observation"] is not None else []


def list_repos(connection: sqlite3.Connection, *, limit: object = DEFAULT_LIMIT, cursor: object = None,
               now: Callable[[], datetime] = _utc_now, **filters: object) -> dict:
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= MAX_LIMIT:
        raise IndexStoreError(INVALID_INPUT, f"limit must be an integer from 1 to {MAX_LIMIT}")
    if cursor is not None and not isinstance(cursor, str):
        raise IndexStoreError(INVALID_INPUT, "cursor must be a string")
    unknown = sorted(set(filters) - set(FILTERS))
    if unknown:
        raise IndexStoreError(INVALID_INPUT, "unknown input: " + ", ".join(unknown))
    after = _decode(cursor) if cursor else None
    f = project_filter(connection, **filters)
    # A read never migrates the index: an older one has no git assessment, which reads as unknown.
    git = ("o.git_status, o.last_commit_at, o.last_activity_at" if connection.execute("PRAGMA user_version").fetchone()[0] >= 15
           else "NULL AS git_status, NULL AS last_commit_at, NULL AS last_activity_at")
    version = connection.execute("PRAGMA user_version").fetchone()[0]
    change = "o.last_change_at" if version >= 18 else "NULL AS last_change_at"
    window = "COALESCE(ws.activity_days, 14)" if version >= 18 else "14"
    settings = " LEFT JOIN workspace_settings ws ON ws.root = pc.root" if version >= 18 else ""
    where, args = list(f.where), list(f.args)
    if after:
        where.append("(lower(p.display_name), p.project_id) > (?, ?)")
        args += list(after)
    rows = connection.execute(
        f"SELECT p.project_id, p.display_name, p.state, {f.activity.effective} AS activity, {f.activity.mark} AS activity_mark, {f.activity.source} AS activity_source, {window} AS activity_days, p.identity_status, lower(p.display_name) AS name_key,"
        " EXISTS (SELECT 1 FROM review_flags rf WHERE rf.project_id = p.project_id AND rf.state = 'open') AS flagged,"
        " (SELECT COUNT(*) FROM checkouts x WHERE x.project_id = p.project_id AND x.state = 'active') AS n_active,"
        " pc.checkout_id, pc.root, pc.remote_provider, pc.remote_host, pc.remote_identity,"
        " o.observation_id, o.status AS ostatus, o.code_files, o.documentation_files, o.other_files, o.markers_version,"
        f" {git}, {change},"
        " EXISTS (SELECT 1 FROM report_observations r WHERE r.checkout_id = pc.checkout_id AND r.status = 'present') AS has_report,"
        " EXISTS (SELECT 1 FROM checkout_profiles cp WHERE cp.checkout_id = pc.checkout_id AND cp.status = 'valid') AS has_profile"
        " FROM projects p"
        " LEFT JOIN checkouts pc ON pc.checkout_id = (SELECT checkout_id FROM checkouts WHERE project_id = p.project_id"
        " AND state = 'active' ORDER BY path_key LIMIT 1)"
        " LEFT JOIN language_observations o ON o.observation_id = (SELECT MAX(observation_id) FROM language_observations WHERE checkout_id = pc.checkout_id)"
        f"{settings} WHERE {' AND '.join(where)} ORDER BY name_key, p.project_id LIMIT ?",
        (*args, limit + 1),
    ).fetchall()
    page = rows[:limit]
    observations = [r["observation_id"] for r in page if r["observation_id"] is not None]
    languages = _grouped(connection, "SELECT observation_id, label FROM checkout_languages WHERE observation_id IN ({}) ORDER BY label", observations)
    technologies = _grouped(connection, "SELECT observation_id, key FROM checkout_technologies WHERE observation_id IN ({}) ORDER BY key", observations)
    detected = _grouped(connection, "SELECT observation_id, marker FROM checkout_markers WHERE observation_id IN ({})", observations)
    main = _primary(connection, observations)
    components = _components(connection, observations)
    repos = []
    for r in page:
        observed = r["observation_id"] is not None
        organization, name = split_identity(r["remote_identity"])
        repos.append({
            "project_id": r["project_id"], "display_name": r["display_name"], "state": r["state"], "activity": r["activity"] or "unknown", "activity_mark": r["activity_mark"], "activity_source": r["activity_source"], "activity_days": r["activity_days"],
            "identity_status": r["identity_status"], "has_open_candidates": bool(r["flagged"]),
            "workspace": r["root"], "provider": (r["remote_provider"] or "none") if r["checkout_id"] is not None else None,
            "host": r["remote_host"], "organization": organization, "repo_name": name, "checkouts_active": r["n_active"],
            "components": components.get(r["observation_id"], []), "primary_language": main.get(r["observation_id"]), "counts": _counts(r), "languages": sorted(set(languages.get(r["observation_id"], []))),
            "technologies": sorted(set(technologies.get(r["observation_id"], []))),
            "markers": _markers(r, set(detected.get(r["observation_id"], []))),
            "last_commit_at": r["last_commit_at"], "last_activity_at": r["last_activity_at"], "last_change_at": r["last_change_at"],
            "git_status": (r["git_status"] or "unknown") if observed else "unknown",
            "has_report": bool(r["has_report"]), "has_profile": bool(r["has_profile"]),
        })
    more = len(rows) > limit
    last = page[-1] if page else None
    return _envelope(connection, {"repos": repos, "page": {"limit": limit, "next_cursor": _encode(last["name_key"], last["project_id"]) if more and last else None,
                                                          "has_more": more}}, now())
