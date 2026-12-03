"""Backend operations that need no index or only read it. Shared by the command line and the runtime actions.

Each function returns the shared envelope and raises ``IndexStoreError`` with a stable code on failure.
"""

from __future__ import annotations

import os
from collections.abc import Callable, Mapping
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from vyasa import __version__
from vyasa.adapters.sqlite import reports
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import profile_context
from vyasa.application import analysis
from vyasa.application import query as queries
from vyasa.application import usage
from vyasa.application.configuration.workspace import check_roots, data_directory, load_workspace_config
from vyasa.application.configuration.workspace_add import add_workspace, remove_workspace
from vyasa.application.configuration.workspace_names import read_name, write_name
from vyasa.application.configuration import workspace_settings
from vyasa.application.indexing.store import index_path
from vyasa.application.scanning.frameworks import default_registry
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, UNAVAILABLE, IndexStoreError
from vyasa.domain.profile import profile_guide as _profile_guide
from vyasa.domain.report import report_template as _report_template
from vyasa.domain.workspace_config import NotConfigured

CAPABILITIES = {"project_scan": 1, "project_activity": 1, "workspace_add": 1, "workspace_remove": 1,"inventory_sort": 1, "agent_usage": 1, "repo_analysis": 1, "workspace_settings": 1}
NO_INDEX = "The index is not available. Run a scan first."


def _envelope(data: dict) -> dict:
    return {"schema_version": "1", "data": data}


def _generated() -> dict:
    return {"generated_at": datetime.now(timezone.utc).isoformat()}


def selected_root(config, requested: str) -> Path:
    key = os.path.normcase(os.path.normpath(requested))
    root = next((r for r in config.roots if os.path.normcase(os.path.normpath(str(r))) == key), None)
    if root is None:
        raise IndexStoreError(INVALID_INPUT, "The workspace is not a configured root.")
    return root


def backend_version() -> dict:
    return _envelope({"version": __version__})


def capabilities() -> dict:
    return _envelope({"capabilities": dict(CAPABILITIES)})


def technologies() -> dict:
    try:
        registry = default_registry()
        entries = [{"key": e.key, "name": e.name, "category": e.category, "ecosystem": e.ecosystem, "stack": e.stack,
                    "detected_by": [*(["dependency"] if e.dependencies else []), *(["file"] if e.files else [])]}
                   for e in sorted(registry.entries, key=lambda e: (e.name.casefold(), e.key))]
    except Exception:  # noqa: BLE001 - avoid exposing internal paths
        raise IndexStoreError(INTERNAL_ERROR, "The technology catalog is unavailable.") from None
    return _envelope({"registry_version": registry.version, "technologies": entries})


def workspaces(environ: Mapping[str, str]) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    days = _activity_days(environ)
    return _envelope({"workspaces": [
        {"root": str(item.root), "status": item.status, "name": read_name(data_directory(environ), item.root),
         "activity_days": days.get(str(item.root), workspace_settings.DEFAULT_ACTIVITY_DAYS)}
        for item in check_roots(config)]})


def _activity_days(environ: Mapping[str, str]) -> dict[str, int]:
    """The stored activity windows. Listing workspaces works without an index, and never migrates one."""
    path = index_path(environ)
    if not path.is_file():
        return {}
    try:
        connection = open_index(path, read_only=True)
        try:
            return workspace_settings.read_all(connection)
        finally:
            connection.close()
    except (IndexStoreError, OSError):
        return {}


def workspace_set_activity_days(environ: Mapping[str, str], root: str, days: object) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    configured = selected_root(config, root)
    workspace_settings.validate_days(days)
    connection = open_index(index_path(environ))  # a setting may be made before the first scan: the index is created and migrated
    try:
        value = workspace_settings.write_days(connection, str(configured), days)
    finally:
        connection.close()
    return _envelope({"root": str(configured), "activity_days": value})


def read(environ: Mapping[str, str], function: Callable[..., Any], *args: object, **kwargs: object) -> Any:
    """Open the index read-only for one question. Never creates or updates it."""
    path = index_path(environ)
    if not path.is_file():
        raise IndexStoreError(UNAVAILABLE, NO_INDEX)
    connection = open_index(path, read_only=True)
    try:
        return function(connection, *args, **kwargs)
    finally:
        connection.close()


def index_status(environ: Mapping[str, str]) -> dict:
    return read(environ, queries.get_index_status)


def search_projects(environ: Mapping[str, str], *, workspace: str | None = None, **filters: object) -> dict:
    resolved = None
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        resolved = str(selected_root(config, workspace))
    return read(environ, queries.search_projects, workspace=resolved, **filters)


def get_project(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project, project_id)


def project_checkouts(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project_checkouts, project_id)


def project_dependencies(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project_dependencies, project_id)


def project_context(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, profile_context.profile_context, project_id)


def project_report(environ: Mapping[str, str], project_id: str, section: str | None = None) -> dict:
    return read(environ, queries.get_project_report, project_id, section)


def related_projects(environ: Mapping[str, str], project_id: str, **options: object) -> dict:
    return read(environ, queries.find_related_projects, project_id, **options)


def profile_guide() -> dict:
    return {"schema_version": queries.SCHEMA_VERSION, "data": _profile_guide(), "meta": _generated()}


def report_template(environ: Mapping[str, str]) -> dict:
    """The template with the limits the latest scan applied, or the defaults when there is no usable index."""
    limits, source = None, "default"
    try:
        found = read(environ, reports.latest_limits)
    except Exception:  # noqa: BLE001 - the template must work without a usable index
        found = None
    if found is not None:
        limits, source = found, "index"
    return {"schema_version": queries.SCHEMA_VERSION, "data": _report_template(limits, source), "meta": _generated()}


def workspace_add(environ: Mapping[str, str], root: str) -> dict:
    return _envelope({"root": add_workspace(environ, root)})


def workspace_remove(environ: Mapping[str, str], root: str) -> dict:
    return _envelope({"root": remove_workspace(environ, root)})


def workspace_set_name(environ: Mapping[str, str], root: str, name: str) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    configured = selected_root(config, root)
    return _envelope({"root": str(configured), "name": write_name(data_directory(environ), configured, name)})


def set_activity(environ: Mapping[str, str], project_id: str, activity: str) -> dict:
    path = index_path(environ)
    if activity not in ("active", "inactive", "auto") or not project_id or not path.is_file():
        raise IndexStoreError(INVALID_INPUT, "Invalid activity request or unavailable index.")
    connection = open_index(path)
    try:
        changed = connection.execute("UPDATE projects SET activity = ? WHERE project_id = ?", (None if activity == "auto" else activity, project_id)).rowcount
    finally:
        connection.close()
    if not changed:
        raise IndexStoreError(INVALID_INPUT, "Project not found.")
    return _envelope({"project_id": project_id, "activity": activity})


def usage_refresh(environ: Mapping[str, str]) -> dict:
    path = index_path(environ)
    if not path.is_file():
        raise IndexStoreError(UNAVAILABLE, NO_INDEX)
    connection = open_index(path)
    try:
        return usage.refresh(connection, environ)
    finally:
        connection.close()


def usage_summary(environ: Mapping[str, str]) -> dict:
    return read(environ, usage.summary)


def usage_query(environ: Mapping[str, str], *, workspace: str | None = None, **filters: object) -> dict:
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        workspace = str(selected_root(config, workspace))
    return read(environ, usage.query, workspace=workspace, **filters)


def analysis_repos(environ: Mapping[str, str], *, workspace: str | None = None, **options: object) -> dict:
    resolved = None
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        resolved = str(selected_root(config, workspace))
    return read(environ, analysis.list_repos, workspace=resolved, **options)
