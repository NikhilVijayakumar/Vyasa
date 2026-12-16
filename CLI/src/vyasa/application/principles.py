"""Principle files: what a framework, the company or a product intends for one aspect, and which version the person locked.

A principle file is `conformance/principles/<aspect>.md` in the repository it speaks for, so it is versioned with the code.
A lock keeps the approved text here, on this machine: an audit reads the locked text, not later edits.
"""
from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Mapping
from pathlib import Path

from vyasa.application import conformance, delivery, operations, team
from vyasa.application.configuration.workspace import data_directory
from vyasa.application.repository_files import read_files
from vyasa.domain import stacks
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

ASPECTS = ("localization", "theme-and-color", "spacing-and-placement", "components", "folder-structure", "library-use", "api-calling",
           "api-design", "react-architecture", "electron", "typescript", "python", "cli-practices", "agent-configuration", "design-direction")
# the words that mark a knowledge document as background for an aspect
TOPICS = {"localization": ("locali",), "theme-and-color": ("theming", "token", "visual"), "spacing-and-placement": ("token", "visual", "layout"),
          "components": ("component",), "folder-structure": ("structure", "scaffold", "architecture"), "library-use": ("public-api", "dependenc", "consumer"),
          "api-calling": ("transport", "async"), "api-design": ("api",), "react-architecture": ("mvvm", "view-state", "state-rendering"),
          "electron": ("electron",), "typescript": ("typescript", "build"), "python": ("python", "packaging"), "cli-practices": ("cli", "error"),
          "agent-configuration": ("agent", "crew", "configuration"), "design-direction": ("visual", "design")}
MAX_REFERENCES = 12
MAX_REFERENCE_CHARS = 20000
CHECKS = ("code", "graph", "judgement")
COMPANY = "vyasa"  # holds what no framework owns
HEADINGS = {"Intent": "intent", "Principles": "principles", "Good example": "good", "Bad example": "bad"}
MAX_TEXT = 4000
MAX_PRINCIPLES = 40
ITEM = re.compile(r"\d+\.\s+(.*?)\s+\(check: (\w+)\)")


def _fail(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def parse(text: str) -> dict:
    """The fields of a principle file. Anything this shape cannot hold is refused, so saving never drops it."""
    body = re.sub(r"\A---\n.*?\n---\n", "", text.replace("\r\n", "\n"), flags=re.S)
    parts = re.split(r"^## (.+)$", body, flags=re.M)
    if any(line.strip() and not line.startswith("# ") for line in parts[0].splitlines()):
        raise _fail("text before the first heading: edit this file by hand")
    found = {"intent": "", "principles": [], "good": "", "bad": ""}
    for heading, content in zip(parts[1::2], parts[2::2]):
        key = HEADINGS.get(heading.strip())
        if key is None:
            raise _fail(f"unknown heading '{heading.strip()}': edit this file by hand")
        if key != "principles":
            found[key] = content.strip()
            continue
        for line in filter(None, (line.strip() for line in content.splitlines())):
            item = ITEM.fullmatch(line)
            if not item or item[2] not in CHECKS:
                raise _fail(f"a principle is 'N. text (check: {'|'.join(CHECKS)})', got: {line[:80]}")
            found["principles"].append({"text": item[1], "check": item[2]})
    return found


def render(aspect: str, fields: object) -> str:
    """The file for these fields, or INVALID_INPUT naming what is wrong with them."""
    if not isinstance(fields, dict) or set(fields) != set(HEADINGS.values()):
        raise _fail("principles need intent, principles, good and bad")
    for key in ("intent", "good", "bad"):
        value = fields[key]
        if not isinstance(value, str) or len(value) > MAX_TEXT or re.search(r"^## ", value, re.M):
            raise _fail(f"{key} is up to {MAX_TEXT} characters without '## ' headings")
    items = fields["principles"]
    if not isinstance(items, list) or len(items) > MAX_PRINCIPLES:
        raise _fail(f"at most {MAX_PRINCIPLES} principles")
    for item in items:
        if not (isinstance(item, dict) and isinstance(item.get("text"), str) and 0 < len(item["text"].strip()) <= 500
                and "\n" not in item["text"].strip() and item.get("check") in CHECKS):
            raise _fail("each principle is one line of up to 500 characters with a check: " + ", ".join(CHECKS))
    title = aspect.replace("-", " ").capitalize()
    lines = "\n".join(f"{n}. {item['text'].strip()} (check: {item['check']})" for n, item in enumerate(items, 1))
    sections = {"Intent": fields["intent"].strip(), "Principles": lines, "Good example": fields["good"].strip(), "Bad example": fields["bad"].strip()}
    return f"---\ntype: Principles\ntitle: {title}\n---\n\n# {title}\n" + "".join(f"\n## {name}\n\n{body}\n" for name, body in sections.items())


def layer(folder: str, frameworks: set[str]) -> str:
    name = _key(folder)
    return "framework" if name in frameworks else "company" if name == COMPANY else "product"


def sources(environ: Mapping[str, str]) -> dict:
    """The indexed repositories a principle can speak for, each with its layer, and the aspects there are."""
    frameworks = {_key(name) for name in json.loads(team.RULES.read_text(encoding="utf-8"))["frameworks"]}
    found, cursor = [], None
    while True:
        data = operations.search_projects(environ, limit=100, **({"cursor": cursor} if cursor else {}))["data"]
        found += [{"id": p["project_id"], "name": p["display_name"], "layer": layer(p["display_name"], frameworks)} for p in data["projects"]]
        cursor = data.get("next_cursor")
        if not cursor:
            return {"sources": found, "aspects": list(ASPECTS)}


def _file(environ: Mapping[str, str], project_id: str, aspect: str) -> Path:
    if aspect not in ASPECTS:
        raise _fail("no such aspect")
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        raise _fail("the repository has no folder on this machine")
    root = Path(checkout).resolve()
    path = root / "conformance" / "principles" / f"{aspect}.md"
    if not path.resolve().is_relative_to(root):  # a linked folder or file must not lead outside the repository
        raise _fail("the principle file leads outside the repository")
    return path


def _text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return ""
    except (OSError, UnicodeError) as error:
        raise _fail(f"cannot read {path}: {error}") from error


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest() if text else ""


def _locks(environ: Mapping[str, str]) -> dict:
    try:
        return json.loads((data_directory(environ) / "principles.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def _frameworks_of(environ: Mapping[str, str], project_id: str) -> list[dict]:
    """The indexed framework repositories this repository builds on, found from its manifests."""
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        return []
    rules = json.loads(team.RULES.read_text(encoding="utf-8"))
    files, _skipped = read_files(Path(checkout), lambda path: path.rsplit("/", 1)[-1] in team.MANIFESTS)
    detected = stacks.detect(files, rules)
    used = {_key(name) for name in detected["frameworks"]} | ({_key(detected["framework"])} if detected["framework"] else set())
    return [s for s in sources(environ)["sources"] if s["layer"] == "framework" and _key(s["name"]) in used]


def _locked_fields(environ: Mapping[str, str], locks: dict, project_id: str, aspect: str) -> dict | None:
    lock = locks.get(str(_file(environ, project_id, aspect)))
    return {"version": lock["version"], **parse(lock["text"])} if lock else None


def references(environ: Mapping[str, str], project_id: str, aspect: str) -> dict:
    """The repository's own knowledge documents about an aspect, to read while writing. Read-only."""
    if aspect not in ASPECTS:
        raise _fail("no such aspect")
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        return {"documents": []}

    def wanted(path: str) -> bool:
        name = path.rsplit("/", 1)[-1]
        return path.startswith("knowledge/") and name.endswith(".md") and name != "index.md" and any(word in name for word in TOPICS[aspect])

    files, _skipped = read_files(Path(checkout), wanted)
    return {"documents": [{"path": path, "text": files[path][:MAX_REFERENCE_CHARS]} for path in sorted(files)[:MAX_REFERENCES]]}


def get(environ: Mapping[str, str], project_id: str, aspect: str) -> dict:
    path = _file(environ, project_id, aspect)
    text = _text(path)
    locks = _locks(environ)
    lock = locks.get(str(path))
    inherited = []  # what a product is bound by: its frameworks' locked principles, shown read-only
    name = Path(delivery._checkout(environ, project_id)).name  # noqa: SLF001
    frameworks = {_key(n) for n in json.loads(team.RULES.read_text(encoding="utf-8"))["frameworks"]}
    if layer(name, frameworks) == "product":
        for source in _frameworks_of(environ, project_id):
            if found := _locked_fields(environ, locks, source["id"], aspect):
                inherited.append({"name": source["name"], **found})
    return {"path": str(path), "hash": _hash(text), "fields": parse(text), "inherited": inherited,
            "locked": lock and {"version": lock["version"], "by": lock["by"], "current": lock["hash"] == _hash(text)}}


def save(environ: Mapping[str, str], project_id: str, aspect: str, fields: object, base_hash: str) -> dict:
    path = _file(environ, project_id, aspect)
    text = _text(path)
    if _hash(text) != base_hash:
        raise _fail("the file changed since it was opened: reload it")
    parse(text)  # never overwrite a file whose content the fields cannot hold
    new = render(aspect, fields)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(new, encoding="utf-8")
    return get(environ, project_id, aspect)


def lock(environ: Mapping[str, str], project_id: str, aspect: str, file_hash: str, user: str) -> dict:
    """The person's approval of exactly this text."""
    path = _file(environ, project_id, aspect)
    text = _text(path)
    if not text or _hash(text) != file_hash:
        raise _fail("lock what you see: save or reload first")
    if not user or len(user) > 80:
        raise _fail("a lock needs a user")
    locks = _locks(environ)
    old = locks.get(str(path))
    if not old or old["hash"] != file_hash:
        locks[str(path)] = {"version": (old["version"] if old else 0) + 1, "hash": file_hash, "by": user, "text": text}
        store = data_directory(environ) / "principles.json"
        store.parent.mkdir(parents=True, exist_ok=True)
        store.write_text(json.dumps(locks, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return get(environ, project_id, aspect)


def audit_path(environ: Mapping[str, str], repository: str, aspect: str = "") -> dict:
    """`audit` for someone who has a folder, not a project id: an employee in a terminal."""
    wanted = Path(repository).resolve()
    for source in sources(environ)["sources"]:
        checkout = delivery._checkout(environ, source["id"])  # noqa: SLF001
        if checkout and Path(checkout).resolve() == wanted:
            return audit(environ, source["id"], aspect)
    raise _fail("this folder is not an indexed repository: add its workspace and scan")


def status(check: str, linked: list[dict], failed: bool, idle: set[str], incomplete: bool) -> str:
    """One principle's result. Only a complete rule that ran and found nothing is a pass."""
    if failed:
        return "fail"
    ran = [rule for rule in linked if f"{rule['framework']}/{rule['rule']}" not in idle]
    if not ran:
        return "needs review" if check == "judgement" else "not checked"
    return "needs review" if incomplete or check == "judgement" or any(rule["partial"] for rule in ran) else "pass"


def audit(environ: Mapping[str, str], project_id: str, aspect: str = "") -> dict:
    """A repository against the locked principles that bind it, one aspect or all. Code rules decide what they can."""
    if aspect and aspect not in ASPECTS:
        raise _fail("no such aspect")
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        raise _fail("the repository has no folder on this machine")
    frameworks = _frameworks_of(environ, project_id)
    company = [s for s in sources(environ)["sources"] if s["layer"] == "company"]
    binding = {s["id"]: s["name"] for s in [*company, *frameworks]}
    own = next((s["name"] for s in sources(environ)["sources"] if s["id"] == project_id), Path(checkout).name)
    binding.setdefault(project_id, own)

    folders = [delivery._checkout(environ, s["id"]) for s in frameworks]  # noqa: SLF001
    folders = [f for f in folders if f and (Path(f) / "conformance" / "rules.json").is_file()]
    rules = [rule for folder in folders for rule in conformance.load_rules(folder)]
    report = conformance.check(checkout, folders) if folders else {"findings": [], "notChecked": [], "skipped": [], "truncated": False}
    idle, incomplete = set(report["notChecked"]), bool(report["skipped"] or report["truncated"])

    locks, results, unlocked = _locks(environ), [], []
    for name in [aspect] if aspect else ASPECTS:
        found = [(source, fields) for source_id, source in binding.items() if (fields := _locked_fields(environ, locks, source_id, name))]
        if not found:
            unlocked.append(name)
        for source, fields in found:
            principles = []
            for number, item in enumerate(fields["principles"], 1):
                # ponytail: rules point at a principle by its number, so reordering needs the rule files updated; give principles ids if that bites
                linked = [r for r in rules if (_key(r["framework"]), r["aspect"], r["principle"]) == (_key(source), name, number)]
                ids = {(r["framework"], r["rule"]) for r in linked}
                hits = [f for f in report["findings"] if (f["framework"], f["rule"]) in ids]
                principles.append({**item, "number": number, "status": status(item["check"], linked, bool(hits), idle, incomplete),
                                   "findings": [{"location": h["location"], "evidence": h["evidence"], "title": h["title"]} for h in hits[:20]],
                                   "total": len(hits)})
            results.append({"aspect": name, "source": source, "version": fields["version"], "principles": principles})
    return {"repository": checkout, "results": results, "unlocked": unlocked, "skipped": report["skipped"], "truncated": report["truncated"]}
