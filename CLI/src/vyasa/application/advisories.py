"""Known vulnerabilities of the npm packages the indexed repositories lock.

The rule (common security guideline): only public package names and versions are sent to the public registry. No source, no private package,
no repository configuration, nothing executed, and only when a person starts a review.
"""
from __future__ import annotations

import json
import urllib.request
from collections.abc import Mapping
from pathlib import Path

from vyasa.application import delivery, operations

REGISTRY = "https://registry.npmjs.org/"
BULK = REGISTRY + "-/npm/v1/security/advisories/bulk"
MAX_LINES = 40


def locked(lock: dict) -> dict[str, set[str]]:
    """name -> versions of the packages of a package-lock that come from the public registry."""
    found: dict[str, set[str]] = {}
    for key, entry in (lock.get("packages") or {}).items():
        if "node_modules/" in key and str(entry.get("resolved", "")).startswith(REGISTRY) and entry.get("version"):
            found.setdefault(key.rsplit("node_modules/", 1)[1], set()).add(entry["version"])
    return found


def _ask(packages: dict) -> dict:
    request = urllib.request.Request(BULK, json.dumps(packages).encode(), {"Content-Type": "application/json", "User-Agent": "vyasa"})
    with urllib.request.urlopen(request, timeout=30) as reply:  # noqa: S310 -- a fixed https address
        return json.load(reply)


def report(environ: Mapping[str, str]) -> dict:
    from vyasa.application.principles import _indexed

    wanted: dict[str, set[str]] = {}
    users: dict[str, set[str]] = {}
    for project in _indexed(environ):
        checkout = delivery._checkout(environ, project["id"])  # noqa: SLF001
        if not checkout:
            continue
        for path in (Path(checkout) / "package-lock.json", Path(checkout) / "UI" / "package-lock.json", Path(checkout) / "frontend" / "package-lock.json"):
            try:
                if path.is_symlink() or path.stat().st_size > 20_000_000:
                    continue
                found = locked(json.loads(path.read_text(encoding="utf-8")))
            except (OSError, ValueError, AttributeError):
                continue
            for name, versions in found.items():
                wanted.setdefault(name, set()).update(versions)
                users.setdefault(name, set()).add(project["name"])
    head = "npm advisories (Python packages were NOT checked):"
    if not wanted:
        return {"text": f"{head} no package-lock.json was read"}
    try:
        advisories = _ask({name: sorted(versions) for name, versions in wanted.items()})
    except (OSError, ValueError) as error:
        return {"text": f"{head} NOT CHECKED, the registry did not answer ({type(error).__name__})"}
    order = {"critical": 0, "high": 1, "moderate": 2, "low": 3}
    rows = sorted(((order.get(a.get("severity"), 4), name, a) for name, found in advisories.items() for a in found), key=lambda r: r[:2])
    lines = [f"{a.get('severity')}: {name} {a.get('vulnerable_versions', '')} - {a.get('title', '')} (used by {', '.join(sorted(users.get(name, []))[:5])})" for _, name, a in rows[:MAX_LINES]]
    return {"text": "\n".join([head, *(lines or ["none found"]), *([f"{len(rows) - MAX_LINES} more not shown"] if len(rows) > MAX_LINES else [])])}
