"""The products of Software Solution: the apps Dhi lists for the company, each with its dedicated product owner and its repository.

Dhi and the Riddhi studio are read, read-only. Only the link product -> repository (by project id) is kept here.
ponytail: reads Dhi's and Chakra's tables directly, like team.py; go through the Chakra CLI if their shape starts to move.
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections.abc import Mapping
from pathlib import Path

from vyasa.application import delivery, operations, repos, team
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

APP = team.APP
ALIAS = {"smrithi": "smriti"}  # Dhi spells it differently from the studio's role names
GENERAL = "General"


def _key(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def _open(path: Path) -> sqlite3.Connection | None:
    return sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True) if path.is_file() else None


def company(environ: Mapping[str, str]) -> dict | None:
    """The Dhi company that lists this app, with its apps. None when there is no Dhi or no such company."""
    home = team.studio_home(environ)
    db = _open(home / "riddhi" / "dhi" / "dhi.sqlite") if home else None
    if db is None:
        return None
    try:
        for rid, data in db.execute("SELECT id, data FROM records WHERE kind='companies' AND is_deleted=0"):
            record = json.loads(data)
            if APP in (_key(a) for a in record.get("apps", [])):
                name = str(record.get("name", "")).replace("{company}", environ.get("CHAKRA_COMPANY_NAME") or "Bavans")
                return {"id": rid, "name": name, "apps": [ALIAS.get(_key(a), _key(a)) for a in record.get("apps", [])]}
    except (sqlite3.Error, ValueError, TypeError) as error:
        raise IndexStoreError(INVALID_INPUT, f"cannot read Dhi: {error}") from error
    finally:
        db.close()
    return None


def owners(environ: Mapping[str, str]) -> dict[str, dict]:
    """Product key -> its product owner ({id, name}); the general owner is under GENERAL's key."""
    path = team.studio_database(environ)
    if path is None:
        return {}
    db = _open(path)
    try:
        found = {}
        for eid, name, role in db.execute(
                "SELECT e.id, e.name, r.name FROM c_virtual_employees e JOIN c_role_templates r ON r.id=e.role_template_id "
                "WHERE e.app=? AND e.status='active' AND e.is_deleted=0 AND r.section='Product' AND r.level='owner'", (APP,)):
            found[_key(re.sub(r" Product Owner$", "", role))] = {"id": eid, "name": name}
        return found
    except sqlite3.Error as error:
        raise IndexStoreError(INVALID_INPUT, f"cannot read the studio: {error}") from error
    finally:
        db.close()


def mapped(environ: Mapping[str, str], wanted: list[str]) -> dict[str, dict]:
    """Product -> the indexed repository at the path `repos.env` gives it. A path the index has not seen is left out: scan its workspace."""
    folders = {path: product for product, path in repos.paths(environ).items() if product in wanted and path.is_dir()}
    found, cursor = {}, None
    while folders:
        try:
            data = operations.search_projects(environ, limit=100, **({"cursor": cursor} if cursor else {}))["data"]
        except IndexStoreError:  # no index yet
            break
        for project in data["projects"]:
            for checkout in operations.project_checkouts(environ, project["project_id"])["data"]["checkouts"]:
                if product := folders.pop(Path(checkout["path"]).resolve(), None):
                    found[product] = {"id": project["project_id"], "name": project["display_name"]}
        cursor = data.get("next_cursor")
        if not cursor:
            break
    return found


def repository_of(environ: Mapping[str, str], product: str) -> dict | None:
    """The repository chosen by hand, else the mapped one."""
    return delivery._read(environ)["products"].get(product) or mapped(environ, [product]).get(product)  # noqa: SLF001


def listing(environ: Mapping[str, str]) -> dict:
    """The company and its products. No Dhi means no products: the page then shows workspaces only."""
    firm = company(environ)
    if firm is None:
        return {"company": None, "products": [], "generalOwner": None}
    people, saved = owners(environ), delivery._read(environ)  # noqa: SLF001
    found = mapped(environ, [a for a in firm["apps"] if a not in saved["products"]])
    products = [{"key": a, "name": a.title(), "owner": people.get(a), "repository": saved["products"].get(a) or found.get(a), "approval": saved["approvals"].get(a)} for a in firm["apps"]]
    return {"company": {"id": firm["id"], "name": firm["name"]}, "products": products, "generalOwner": people.get(_key(GENERAL))}


def link(environ: Mapping[str, str], product: str, project_id: str, name: str) -> dict:
    firm = company(environ)
    if firm is None or product not in firm["apps"]:
        raise IndexStoreError(INVALID_INPUT, "not a product of the company")
    if not project_id or len(project_id) > 200 or not name or len(name) > 200:
        raise IndexStoreError(INVALID_INPUT, "a repository needs an id and a name")
    saved = delivery._read(environ)  # noqa: SLF001 -- the same file, so the same reader and writer
    saved["products"][product] = {"id": project_id, "name": name}
    delivery._write(environ, saved)  # noqa: SLF001
    return {"repository": saved["products"][product]}


def approve(environ: Mapping[str, str], product: str, project_id: str, stacks: list[str], employees: list[str], user: str) -> dict:
    """The person's approval of a product's repository, framework and employees. Asked again when the repository or stacks change."""
    firm = company(environ)
    if firm is None or product not in firm["apps"]:
        raise IndexStoreError(INVALID_INPUT, "not a product of the company")
    if _links_to(environ, product) != project_id:
        raise IndexStoreError(INVALID_INPUT, "link the repository to the product first")
    if not user or len(user) > 80:
        raise IndexStoreError(INVALID_INPUT, "approval needs a user")
    saved = delivery._read(environ)  # noqa: SLF001
    saved["approvals"][product] = {"id": project_id, "stacks": sorted(stacks), "employees": sorted(employees), "by": user}
    delivery._write(environ, saved)  # noqa: SLF001
    return {"approval": saved["approvals"][product]}


def _links_to(environ: Mapping[str, str], product: str) -> str:
    return (repository_of(environ, product) or {}).get("id", "")
