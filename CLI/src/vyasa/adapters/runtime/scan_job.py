"""The scan as a managed job: it runs off the event loop, reports progress per workspace root and stops between roots.

Cancellation is cooperative. The root being scanned finishes and is committed (a run is stored whole or not at all),
then the job stops and reports what was done. Nothing about a root that was not reached is claimed.
"""

from __future__ import annotations

import asyncio
import os
import threading
from collections.abc import Callable, Mapping
from dataclasses import replace

from vyasa.adapters.sqlite.database import open_index
from vyasa.application.configuration.workspace import load_workspace_config
from vyasa.application.indexing.project_scan import scan_project
from vyasa.application.indexing.scan import scan_workspace
from vyasa.application.indexing.store import index_path
from vyasa.application.operations import selected_root
from vyasa.domain.index import UNAVAILABLE, IndexStoreError
from vyasa.domain.workspace_config import ConfigError, NotConfigured

Progress = Callable[[str, dict], None]


def preflight(environ: Mapping[str, str], payload: dict) -> None:
    """Fail at submission, not later, when the scan could not start at all."""
    if "workspace" in payload and "project_id" in payload:
        raise IndexStoreError("INVALID_INPUT", "Give a workspace or a project, not both.")
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    if "workspace" in payload:
        selected_root(config, payload["workspace"])


def run_scan(environ: Mapping[str, str], payload: dict, stop: threading.Event, progress: Progress) -> dict:
    """Blocking. One workspace scan (all roots, or one) or one project scan."""
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    owner = f"adhara-{os.getpid()}"
    connection = open_index(index_path(environ))
    try:
        if "project_id" in payload:
            return {"scope": "project", **scan_project(config, connection, payload["project_id"], owner=owner)}
        roots = (selected_root(config, payload["workspace"]),) if "workspace" in payload else tuple(config.roots)
        done = []
        for number, root in enumerate(roots, start=1):
            if stop.is_set():
                break
            result = scan_workspace(replace(config, roots=(root,)), connection, owner=owner)[0]
            done.append({"root": str(root), "status": result.stored.status, "counts": dict(result.stored.counts),
                         "repositories": len(result.run.repositories)})
            progress("scan.progress", {"roots_done": number, "roots_total": len(roots), "root": str(root),
                                       "status": result.stored.status})
    finally:
        connection.close()
    complete = len(done) == len(roots) and all(item["status"] == "completed" for item in done)
    return {"scope": "workspace", "status": "completed" if complete else "partial", "roots_done": len(done),
            "roots_total": len(roots), "roots": done}


async def scan_job(environ: Mapping[str, str], payload: dict, context) -> dict:
    loop = asyncio.get_running_loop()
    stop = threading.Event()

    def progress(event: str, data: dict) -> None:
        loop.call_soon_threadsafe(context.emit, event, data)  # the transport is written from the loop only

    work = asyncio.ensure_future(asyncio.to_thread(run_scan, environ, payload, stop, progress))
    try:
        return await asyncio.shield(work)
    except asyncio.CancelledError:
        stop.set()
        try:
            outcome = await work  # the root in progress finishes and is committed
            context.emit("scan.partial", {"reason": "cancelled", "roots_done": outcome.get("roots_done"),
                                          "roots_total": outcome.get("roots_total")})
        except (IndexStoreError, ConfigError):
            pass
        raise
