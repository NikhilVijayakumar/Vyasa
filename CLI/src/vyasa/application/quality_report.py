"""The guideline status of a repository, written into that repository and committed there.

It says which guideline version the repository follows and what is open, pending and fixed. Only this one file is written and
committed, on the branch that is checked out; nothing is pushed. Repository hooks are not run.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
from collections.abc import Mapping
from datetime import date
from pathlib import Path

from vyasa.application import delivery, principles
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

REPORT = Path("docs") / "quality" / "guideline-status.md"
MARK = re.compile(r"<!-- open: (\[.*?\]) -->", re.S)


def _fail(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def build(audit: dict, before: str, today: str) -> str:
    """The report for one audit; `before` is the last report, to tell what was fixed since."""
    found = MARK.search(before)
    was_open = set(json.loads(found[1])) if found else set()
    rows = {"open": [], "pending": [], "passed": []}
    keys, passed = [], set()
    for result in audit["results"]:
        for item in result["principles"]:
            key = f"{result['source']}/{result['aspect']}#{item['number']}"
            line = f"- `{key}` {item['text']}"
            if item["status"] == "fail":
                keys.append(key)
                places = ", ".join(f["location"] for f in item["findings"][:5])
                rows["open"].append(f"{line} ({item['total']} findings: {places})")
            elif item["status"] == "pass":
                passed.add(key)
                rows["passed"].append(line)
            else:
                rows["pending"].append(f"{line} ({item['status']})")
    fixed = sorted(was_open & passed)
    # a principle that was open and can no longer be decided stays open: not checked is not fixed
    unknown = sorted(was_open - passed - set(keys))
    keys += unknown
    rows["open"] += [f"- `{key}` was open and was not decided this time" for key in unknown]
    versions = sorted({f"- {r['source']} / {r['aspect']}: version {r['version']} (latest {r['latest']})" for r in audit["results"]})

    def part(title: str, lines: list[str]) -> str:
        return f"\n## {title} ({len(lines)})\n\n" + ("\n".join(lines) if lines else "None.") + "\n"

    return ("---\ntype: Quality status\ntitle: Guideline status\n---\n\n"
            f"# Guideline status, {today}\n\n<!-- open: {json.dumps(sorted(set(keys)))} -->\n"
            + part("Guideline versions", versions) + part("Open", rows["open"]) + part("Fixed since the last report", [f"- `{k}`" for k in fixed])
            + part("Pending review or not checked", rows["pending"]) + part("Passed", rows["passed"]))


def _git(root: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(root), "-c", f"core.hooksPath={os.devnull}", *args], capture_output=True, text=True, timeout=60)


def write(environ: Mapping[str, str], project_id: str) -> dict:
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        raise _fail("the repository has no folder on this machine")
    root = Path(checkout).resolve()
    path = root / REPORT
    if not path.resolve().is_relative_to(root):  # a linked folder must not lead outside the repository
        raise _fail("the report would be written outside the repository")
    before = path.read_text(encoding="utf-8") if path.is_file() else ""
    text = build(principles.audit(environ, project_id), before, date.today().isoformat())
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    branch = _git(root, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip()
    added = _git(root, "add", "--", REPORT.as_posix())
    if added.returncode:
        raise _fail(f"written but not committed: {added.stderr.strip()[:300]}")
    if not _git(root, "diff", "--cached", "--quiet", "--", REPORT.as_posix()).returncode:
        return {"path": str(path), "branch": branch, "committed": False}  # nothing changed since the last report
    done = _git(root, "commit", "-m", "docs: guideline status", "--", REPORT.as_posix())
    if done.returncode:
        raise _fail(f"written but not committed: {(done.stderr or done.stdout).strip()[:300]}")
    return {"path": str(path), "branch": branch, "committed": True}
