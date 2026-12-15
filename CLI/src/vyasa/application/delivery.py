"""What the repository page needs beyond the scan: its stacks, the studio project its work goes to, the time a person spent on it,
and creating a new repository. The projects themselves live in Chakra; only the link (by id, so either may be renamed) is kept here.
"""
from __future__ import annotations

import json
import re
import subprocess
from collections.abc import Mapping
from pathlib import Path

from vyasa.application import operations, team
from vyasa.application.configuration.workspace import data_directory
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,79}")
MAX_TICK = 60  # seconds one report may add: a page that was left open cannot claim hours at once


def _store(environ: Mapping[str, str]) -> Path:
    return data_directory(environ) / "delivery.json"


def _read(environ: Mapping[str, str]) -> dict:
    try:
        saved = json.loads(_store(environ).read_text(encoding="utf-8"))
    except FileNotFoundError:
        saved = {}
    return {"links": saved.get("links", {}), "time": saved.get("time", {}), "products": saved.get("products", {}), "approvals": saved.get("approvals", {})}


def _write(environ: Mapping[str, str], saved: dict) -> None:
    _store(environ).parent.mkdir(parents=True, exist_ok=True)
    _store(environ).write_text(json.dumps(saved, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def _checkout(environ: Mapping[str, str], project_id: str) -> str:
    found = operations.project_checkouts(environ, project_id)["data"]["checkouts"]
    return next((c["path"] for c in found if Path(c["path"]).is_dir()), "")


def view(environ: Mapping[str, str], project_id: str, user: str = "local", add: list[str] | None = None, remove: list[str] | None = None) -> dict:
    path = _checkout(environ, project_id)
    found = team.propose(path, add or [], remove or [], environ) if path else {"stacks": [], "removed": [], "isFramework": None}
    saved = _read(environ)
    return {"path": path, "stacks": [{k: s[k] for k in ("stack", "source", "evidence")} for s in found["stacks"]], "removed": found["removed"],
            "isFramework": found["isFramework"], "studioProject": saved["links"].get(project_id, ""), "seconds": saved["time"].get(user, {}).get(project_id, 0)}


def link(environ: Mapping[str, str], project_id: str, studio_project: str) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", studio_project):
        raise IndexStoreError(INVALID_INPUT, "not a project id")
    saved = _read(environ)
    saved["links"][project_id] = studio_project
    _write(environ, saved)
    return {"studioProject": studio_project}


def add_time(environ: Mapping[str, str], project_id: str, user: str, seconds: int) -> dict:
    if not isinstance(seconds, int) or not 0 < seconds <= MAX_TICK or not user or len(user) > 80:
        raise IndexStoreError(INVALID_INPUT, f"time is 1 to {MAX_TICK} seconds for a user")
    saved = _read(environ)
    mine = saved["time"].setdefault(user, {})
    mine[project_id] = mine.get(project_id, 0) + seconds
    _write(environ, saved)
    return {"seconds": mine[project_id]}


def create_repository(environ: Mapping[str, str], root: str, name: str, stacks: list[str]) -> dict:
    """A new git repository inside a configured workspace: a README and the chosen stacks. The first work on it builds the rest."""
    roots = [w["root"] for w in operations.workspaces(environ)["data"]["workspaces"]]
    if root not in roots:
        raise IndexStoreError(INVALID_INPUT, "not a configured workspace")
    if not NAME.fullmatch(name or ""):
        raise IndexStoreError(INVALID_INPUT, "the name may hold letters, digits, dot, hyphen and underscore, and starts with a letter or digit")
    if not stacks:
        raise IndexStoreError(INVALID_INPUT, "choose at least one stack")
    folder = Path(root) / name
    try:
        folder.mkdir()
    except FileExistsError:
        raise IndexStoreError(INVALID_INPUT, f"{folder} already exists") from None
    (folder / "README.md").write_text(f"# {name}\n\nStacks: {', '.join(stacks)}\n", encoding="utf-8")
    subprocess.run(["git", "init", "--quiet", str(folder)], check=True)
    team.propose(str(folder), stacks, [], environ)  # nothing to detect yet: remember what was chosen
    return {"path": str(folder)}
