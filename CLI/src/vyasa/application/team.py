"""Propose the stacks and team of a repository, and keep what the person corrected.

Teams and workflows are not copied: they are read, read-only, from Chakra's studio database, where Samanvaya defines them.
ponytail: this reads Chakra's tables directly; go through the Chakra CLI if their shape starts to move.
"""
from __future__ import annotations

import json
import os
import sqlite3
from collections.abc import Mapping
from pathlib import Path

from vyasa.application.configuration.workspace import data_directory
from vyasa.application.repository_files import read_files
from vyasa.domain import stacks
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

APP = "vyasa"
RULES = Path(__file__).resolve().parents[1] / "data" / "stacks.json"
MANIFESTS = ("package.json", "pyproject.toml", "chakra-app.json")


def studio_home(environ: Mapping[str, str]) -> Path | None:
    """The data folder shared with Chakra: named, else the folder holding this app's own data, which is where Chakra puts it."""
    if named := environ.get("VYASA_STUDIO_HOME") or environ.get("CHAKRA_HOME"):
        return Path(named)
    own = environ.get("CHAKRA_APP_DATA")
    return Path(own).parent if own else None


def studio_database(environ: Mapping[str, str]) -> Path | None:
    home = studio_home(environ)
    path = home / "riddhi" / "riddhi.sqlite" if home else None
    return path if path and path.is_file() else None


def teams(environ: Mapping[str, str]) -> dict[str, list[dict]] | None:
    """Stack (the name of its workflow) -> the people who do its steps. None when there is no studio to read."""
    path = studio_database(environ)
    if path is None:
        return None
    try:
        db = sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
        try:
            def rows(sql: str):
                return db.execute(sql, (APP,) if "?" in sql else ()).fetchall()

            role_of = dict(rows("SELECT id, role_template_id FROM c_task_templates WHERE is_deleted=0"))
            people: dict[str, list[dict]] = {}
            for name, role, person, department in rows(
                    "SELECT e.name, e.role_template_id, r.name, e.department FROM c_virtual_employees e JOIN c_role_templates r ON r.id=e.role_template_id "
                    "WHERE e.app=? AND e.status='active' AND e.is_deleted=0"):
                people.setdefault(role, []).append({"name": name, "role": person, "department": department})
            found = {}
            for name, steps in rows("SELECT name, steps FROM c_workflows WHERE app=? AND status='active' AND is_deleted=0"):
                roles = dict.fromkeys(role_of.get(step["taskTemplateId"]) for step in json.loads(steps))
                found[name] = [member for role in roles for member in people.get(role, [])]
            return found
        finally:
            db.close()
    except (sqlite3.Error, ValueError, KeyError, TypeError) as error:
        raise IndexStoreError(INVALID_INPUT, f"cannot read the studio at {path}: {error}") from error


def _store(environ: Mapping[str, str]) -> Path:
    return data_directory(environ) / "teams.json"


def _corrections(environ: Mapping[str, str]) -> dict:
    try:
        return json.loads(_store(environ).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def available(environ=os.environ) -> dict:
    found = teams(environ)
    return {"studio": found is not None, "teams": found or {}}


def propose(repository: str, add: list[str], remove: list[str], environ=os.environ) -> dict:
    root = Path(repository).resolve()
    if not root.is_dir():
        raise IndexStoreError(INVALID_INPUT, f"not a folder: {repository}")
    rules = json.loads(RULES.read_text(encoding="utf-8"))
    files, skipped = read_files(root, lambda path: path.rsplit("/", 1)[-1] in MANIFESTS)
    detected = stacks.detect(files, rules)
    crews = teams(environ)
    known = {rule["name"] for rule in rules["stacks"]} | {rule["steward"] for rule in rules["frameworks"].values()} | set(crews or {})
    if itself := detected["framework"]:  # a framework is changed by its stewards, not by an application team
        detected["stacks"] = {rules["frameworks"][itself]["steward"]: [f"this repository is {itself}"]}
    if unknown := sorted(set(add + remove) - known):
        raise IndexStoreError(INVALID_INPUT, f"no such stack: {', '.join(unknown)}. Known: {', '.join(sorted(known))}")

    saved = _corrections(environ)
    mine = saved.get(str(root), {"add": [], "remove": []})
    if add or remove:  # the latest word wins
        mine = {"add": sorted((set(mine["add"]) - set(remove)) | set(add)), "remove": sorted((set(mine["remove"]) - set(add)) | set(remove))}
        saved[str(root)] = mine
        _store(environ).parent.mkdir(parents=True, exist_ok=True)
        _store(environ).write_text(json.dumps(saved, indent=1, sort_keys=True) + "\n", encoding="utf-8")

    chosen = {name: ("detected", found) for name, found in detected["stacks"].items() if name not in mine["remove"]}
    chosen |= {name: ("added", []) for name in mine["add"] if name not in chosen}
    return {"repository": str(root),
            "stacks": [{"stack": name, "source": source, "evidence": found, "team": (crews or {}).get(name, [])} for name, (source, found) in chosen.items()],
            "integration": (crews or {}).get("Integration", []) if len(chosen) > 1 else [],
            "removed": mine["remove"], "frameworks": detected["frameworks"], "isFramework": detected["framework"], "studio": crews is not None,
            "unreadable": sorted(detected["unreadable"] + skipped)}
