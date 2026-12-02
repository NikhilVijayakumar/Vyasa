"""Backend operations that need no index or only read it. Shared by the command line and the runtime actions.

Each function returns the shared envelope and raises ``IndexStoreError`` with a stable code on failure.
"""

from __future__ import annotations

from collections.abc import Mapping
from importlib.metadata import PackageNotFoundError, version

from vyasa.adapters.sqlite.database import open_index
from vyasa.application import query as queries
from vyasa.application.configuration.workspace import check_roots, data_directory, load_workspace_config
from vyasa.application.configuration.workspace_names import read_name
from vyasa.application.indexing.store import index_path
from vyasa.application.scanning.frameworks import default_registry
from vyasa.domain.index import INTERNAL_ERROR, UNAVAILABLE, IndexStoreError
from vyasa.domain.workspace_config import NotConfigured

CAPABILITIES = {"project_scan": 1, "project_activity": 1, "workspace_add": 1, "inventory_sort": 1}


def _envelope(data: dict) -> dict:
    return {"schema_version": "1", "data": data}


def backend_version() -> dict:
    try:
        return _envelope({"version": version("vyasa")})
    except PackageNotFoundError:
        raise IndexStoreError(INTERNAL_ERROR, "Backend version metadata is unavailable.") from None


def capabilities() -> dict:
    return _envelope({"capabilities": dict(CAPABILITIES)})


def technologies() -> dict:
    try:
        registry = default_registry()
        entries = [{"key": e.key, "name": e.name, "category": e.category, "ecosystem": e.ecosystem}
                   for e in sorted(registry.entries, key=lambda e: (e.name.casefold(), e.key))]
    except Exception:  # noqa: BLE001 - avoid exposing internal paths
        raise IndexStoreError(INTERNAL_ERROR, "The technology catalog is unavailable.") from None
    return _envelope({"registry_version": registry.version, "technologies": entries})


def workspaces(environ: Mapping[str, str]) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    return _envelope({"workspaces": [
        {"root": str(item.root), "status": item.status, "name": read_name(data_directory(environ), item.root)}
        for item in check_roots(config)]})


def index_status(environ: Mapping[str, str]) -> dict:
    path = index_path(environ)
    if not path.is_file():
        raise IndexStoreError(UNAVAILABLE, "The index is not available. Run a scan first.")
    connection = open_index(path, read_only=True)
    try:
        return queries.get_index_status(connection)
    finally:
        connection.close()
