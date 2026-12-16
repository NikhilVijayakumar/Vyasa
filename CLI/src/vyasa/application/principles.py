"""Guidelines: what is intended per aspect, at four levels, in numbered versions.

Common and programming-language guidelines bind the frameworks; common, language and framework guidelines bind the apps, which may add their own.
The drafts that ship with Vyasa (`data/guidelines/<scope>/<aspect>.md`) are version 1. Publishing adds a version (the AI team decides those).
An app takes the latest version the first time it is audited, without asking; after that it stays until a director approves a move: an approved proposal in Dhi with lines `adopt <scope>/<aspect>@<n>`.
No repository is ever written to. A principle may name a framework's conformance rule, read where it lives.
"""
from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from collections.abc import Mapping
from datetime import date
from pathlib import Path

from vyasa.application import conformance, delivery, operations, team
from vyasa.application.configuration.workspace import data_directory
from vyasa.application.repository_files import read_files
from vyasa.domain import stacks
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

ASPECTS = ("design", "architecture", "security", "build", "build-react", "build-electron", "build-windows", "build-linux", "build-macos", "localization", "theme-and-color", "spacing-and-placement", "components", "folder-structure", "library-use", "api-calling",
           "api-design", "react-architecture", "electron", "typescript", "python", "cli-practices", "agent-configuration", "design-direction")
# the words that mark a knowledge document as background for an aspect
TOPICS = {"design": ("design", "visual"), "architecture": ("architecture",), "security": ("security",), "build": ("build", "packaging"),
          "build-react": ("build",), "build-electron": ("electron", "packaging"), "build-windows": ("packaging",), "build-linux": ("packaging",),
          "build-macos": ("packaging",), "localization": ("locali",), "theme-and-color": ("theming", "token", "visual"), "spacing-and-placement": ("token", "visual", "layout"),
          "components": ("component",), "folder-structure": ("structure", "scaffold", "architecture"), "library-use": ("public-api", "dependenc", "consumer"),
          "api-calling": ("transport", "async"), "api-design": ("api",), "react-architecture": ("mvvm", "view-state", "state-rendering"),
          "electron": ("electron",), "typescript": ("typescript", "build"), "python": ("python", "packaging"), "cli-practices": ("cli", "error"),
          "agent-configuration": ("agent", "crew", "configuration"), "design-direction": ("visual", "design")}
ADOPT = re.compile(r"^\s*adopt ([\w-]+)/([\w-]+)@(\d+)\s*$", re.M)
MAX_REFERENCES = 12
MAX_REFERENCE_CHARS = 20000
CHECKS = ("code", "graph", "judgement")
COMMON = "common"
LANGUAGES = ("python", "typescript")
FRAMEWORK_LANGUAGES = {"adharasutra": ("python", "typescript"), "amsha": ("python",), "astra": ("typescript",), "prati": ("typescript",)}
NAMES = {"common": "Common", "python": "Python", "typescript": "TypeScript"}
DEFAULTS = Path(__file__).resolve().parents[1] / "data" / "guidelines"
HEADINGS = {"Intent": "intent", "Principles": "principles", "Good example": "good", "Bad example": "bad"}
MAX_TEXT = 4000
MAX_PRINCIPLES = 40
ITEM = re.compile(r"\d+\.\s+(.*?)\s+\(check: (\w+)\)(?:\s+\(rule: ([\w.-]+/[\w.-]+)(, partly)?\))?")
RULE = re.compile(r"[\w.-]+/[\w.-]+")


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
            found["principles"].append({"text": item[1], "check": item[2], "rule": item[3] or "", "partly": bool(item[4])})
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
        if item.get("rule") and not (isinstance(item["rule"], str) and RULE.fullmatch(item["rule"])):
            raise _fail("a rule is named framework/rule")
    title = aspect.replace("-", " ").capitalize()
    def line(n: int, item: dict) -> str:
        rule = f" (rule: {item['rule']}{', partly' if item.get('partly') else ''})" if item.get("rule") else ""
        return f"{n}. {item['text'].strip()} (check: {item['check']}){rule}"

    lines = "\n".join(line(n, item) for n, item in enumerate(items, 1))
    sections = {"Intent": fields["intent"].strip(), "Principles": lines, "Good example": fields["good"].strip(), "Bad example": fields["bad"].strip()}
    return f"---\ntype: Principles\ntitle: {title}\n---\n\n# {title}\n" + "".join(f"\n## {name}\n\n{body}\n" for name, body in sections.items())


def _frameworks() -> list[str]:
    return list(json.loads(team.RULES.read_text(encoding="utf-8"))["frameworks"])


def _indexed(environ: Mapping[str, str]) -> list[dict]:
    found, cursor = [], None
    while True:
        data = operations.search_projects(environ, limit=100, **({"cursor": cursor} if cursor else {}))["data"]
        found += [{"id": p["project_id"], "name": p["display_name"]} for p in data["projects"]]
        cursor = data.get("next_cursor")
        if not cursor:
            return found


def _all(environ: Mapping[str, str]) -> list[dict]:
    """Every scope: common, the languages, the frameworks, then each app. `repo` is its indexed repository, empty when it has none."""
    projects = _indexed(environ)
    by_name = {_key(p["name"]): p["id"] for p in projects}
    fixed = [{"id": COMMON, "name": NAMES[COMMON], "layer": "common", "repo": ""}]
    fixed += [{"id": name, "name": NAMES[name], "layer": "language", "repo": ""} for name in LANGUAGES]
    fixed += [{"id": name, "name": name, "layer": "framework", "repo": by_name.get(_key(name), "")} for name in _frameworks()]
    taken = {s["repo"] for s in fixed}
    return fixed + [{"id": p["id"], "name": p["name"], "layer": "product", "repo": p["id"]} for p in projects if p["id"] not in taken]


def _rules(environ: Mapping[str, str], scopes: list[dict]) -> tuple[list[str], list[dict]]:
    """(folders, rules) of the frameworks among these scopes that ship conformance rules. Read only."""
    folders = [delivery._checkout(environ, s["repo"]) for s in scopes if s["layer"] == "framework" and s["repo"]]  # noqa: SLF001
    folders = [f for f in folders if f and (Path(f) / "conformance" / "rules.json").is_file()]
    return folders, [rule for folder in folders for rule in conformance.load_rules(folder)]


def sources(environ: Mapping[str, str]) -> dict:
    """The scopes a guideline can speak for, the aspects, and the rules a principle may name."""
    scopes = _all(environ)
    _folders, rules = _rules(environ, scopes)
    return {"sources": scopes, "aspects": list(ASPECTS), "rules": [{"id": f"{r['framework']}/{r['rule']}", "title": r["title"]} for r in rules]}


def _binding(environ: Mapping[str, str], scopes: list[dict], scope: dict) -> list[dict]:
    """The scopes whose guidelines bind this one, itself not included."""
    if scope["layer"] == "common":
        return []
    languages, frameworks = set(), set()
    if scope["layer"] == "framework":
        languages = set(FRAMEWORK_LANGUAGES[_key(scope["id"])])
    elif scope["layer"] == "product" and (checkout := delivery._checkout(environ, scope["repo"])):  # noqa: SLF001
        files, _skipped = read_files(Path(checkout), lambda path: path.rsplit("/", 1)[-1] in (*team.MANIFESTS, "tsconfig.json"))
        frameworks = {_key(n) for n in stacks.detect(files, json.loads(team.RULES.read_text(encoding="utf-8")))["frameworks"]}
        names = {path.rsplit("/", 1)[-1] for path in files}
        languages = ({"python"} if "pyproject.toml" in names else set()) | ({"typescript"} if "tsconfig.json" in names else set())
    wanted = {COMMON} | languages
    return [s for s in scopes if s["id"] in wanted or (s["layer"] == "framework" and _key(s["id"]) in frameworks)]


def _scope(scopes: list[dict], scope_id: str) -> dict:
    found = next((s for s in scopes if s["id"] == scope_id), None)
    if not found:
        raise _fail("no such scope")
    return found


def _named(scope_id: str, aspect: str) -> str:
    if aspect not in ASPECTS:
        raise _fail("no such aspect")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", scope_id):  # it names a folder of the drafts
        raise _fail("not a scope")
    return f"{scope_id}/{aspect}"


def _text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return ""
    except (OSError, UnicodeError) as error:
        raise _fail(f"cannot read {path}: {error}") from error


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest() if text else ""


def _published(environ: Mapping[str, str]) -> dict:
    """"scope/aspect" -> the texts of its versions, oldest first, for those published beyond the shipped draft."""
    try:
        return json.loads((data_directory(environ) / "guidelines.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def _versions(published: dict, scope_id: str, aspect: str) -> list[str]:
    key = _named(scope_id, aspect)
    if key in published:
        return published[key]
    draft = _text(DEFAULTS / scope_id / f"{aspect}.md")
    return [draft] if draft else []


def adopted(environ: Mapping[str, str], project_id: str) -> dict[str, int]:
    """"scope/aspect" -> the version a director moved this app to, from the approved proposals in Dhi. Read-only; anything not listed is version 1."""
    studio = team.studio_database(environ)
    store = studio.parent / "dhi" / "dhi.sqlite" if studio else None
    if not store or not store.is_file():
        return {}
    name = next((p["name"] for p in _indexed(environ) if p["id"] == project_id), "")
    found: dict[str, int] = {}
    try:
        db = sqlite3.connect(f"{store.resolve().as_uri()}?mode=ro", uri=True)
        try:
            if not db.execute("SELECT 1 FROM sqlite_master WHERE name='app_proposals'").fetchone():
                return {}
            for (description,) in db.execute("SELECT description FROM app_proposals WHERE app='vyasa' AND status='approved' AND (ref=? OR lower(product)=lower(?))",
                                             (project_id, name)):
                for scope_id, aspect, number in ADOPT.findall(description):
                    key = f"{scope_id}/{aspect}"
                    found[key] = max(found.get(key, 1), int(number))
        finally:
            db.close()
    except sqlite3.Error as error:
        raise _fail(f"cannot read Dhi: {error}") from error
    return found


def _pins(environ: Mapping[str, str]) -> dict:
    """project -> "scope/aspect" -> the version that repository first took on."""
    text = _text(data_directory(environ) / "adoption.json")
    return json.loads(text) if text else {}


def _binding_fields(published: dict, moved: dict | None, scope_id: str, aspect: str) -> dict | None:
    """The version that binds: the latest, or for an app (`moved` is given) the one it has adopted."""
    history = _versions(published, scope_id, aspect)
    if not history:
        return None
    number = len(history) if moved is None else min(moved.get(f"{scope_id}/{aspect}", len(history)), len(history))
    return {"version": number, "latest": len(history), **parse(history[number - 1])}


def references(environ: Mapping[str, str], project_id: str, aspect: str) -> dict:
    """The repository's own knowledge documents about an aspect, to read while writing. Read-only."""
    if aspect not in ASPECTS:
        raise _fail("no such aspect")
    repo = _scope(_all(environ), project_id)["repo"]
    checkout = repo and delivery._checkout(environ, repo)  # noqa: SLF001
    if not checkout:
        return {"documents": []}

    def wanted(path: str) -> bool:
        name = path.rsplit("/", 1)[-1]
        return path.startswith("knowledge/") and name.endswith(".md") and name != "index.md" and any(word in name for word in TOPICS[aspect])

    files, _skipped = read_files(Path(checkout), wanted)
    return {"documents": [{"path": path, "text": files[path][:MAX_REFERENCE_CHARS]} for path in sorted(files)[:MAX_REFERENCES]]}


def get(environ: Mapping[str, str], scope_id: str, aspect: str) -> dict:
    """The latest version of one scope's guideline, and what binds it, read-only."""
    published = _published(environ)
    history = _versions(published, scope_id, aspect)
    text = history[-1] if history else ""
    scopes = _all(environ)
    scope = _scope(scopes, scope_id)
    moved = None
    if scope["layer"] == "product":
        approved, first = adopted(environ, scope["repo"]), _pins(environ).get(scope["repo"], {})
        moved = first | {key: max(first.get(key, 1), number) for key, number in approved.items()}
    inherited = [{"name": s["name"], **found} for s in _binding(environ, scopes, scope)
                 if (found := _binding_fields(published, moved, s["id"], aspect))]
    return {"version": len(history), "hash": _hash(text), "fields": parse(text), "inherited": inherited}


def save(environ: Mapping[str, str], project_id: str, aspect: str, fields: object, base_hash: str) -> dict:
    """Publish a new version. Earlier versions are kept: an app may still be on one."""
    published = _published(environ)
    history = _versions(published, project_id, aspect)
    if _hash(history[-1] if history else "") != base_hash:
        raise _fail("a newer version was published since this was opened: reload it")
    new = render(aspect, fields)
    if not history or new != history[-1]:
        published[_named(project_id, aspect)] = [*history, new]
        store = data_directory(environ) / "guidelines.json"
        store.parent.mkdir(parents=True, exist_ok=True)
        store.write_text(json.dumps(published, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return get(environ, project_id, aspect)


def audit_path(environ: Mapping[str, str], repository: str, aspect: str = "") -> dict:
    """`audit` for someone who has a folder, not a project id: an employee in a terminal."""
    wanted = Path(repository).resolve()
    for project in _indexed(environ):
        checkout = delivery._checkout(environ, project["id"])  # noqa: SLF001
        if checkout and Path(checkout).resolve() == wanted:
            return audit(environ, project["id"], aspect)
    raise _fail("this folder is not an indexed repository: add its workspace and scan")


def submit(environ: Mapping[str, str], project_id: str, aspect: str, fields: object) -> dict:
    """The team's new version, published as it is handed back."""
    history = _versions(_published(environ), project_id, aspect)
    return save(environ, project_id, aspect, fields, _hash(history[-1] if history else ""))


REVIEW_DAYS = 30
MAX_DIGEST = 16000  # a task field carries 20,000, and it already holds the story
MAX_FACTS = 60
LEADS = {"prati": "Prati Lead", "astra": "Astra Lead", "amsha": "Amsha Lead", "adhara-sutra": "AdharaSutra Lead", "python": "Python Lead", "typescript": "TypeScript Lead"}
DESIGN = ("design", "theme-and-color", "spacing-and-placement", "components", "localization", "design-direction")


def lead_of(scope_id: str, aspect: str) -> str:
    if aspect == "security" or aspect.startswith("build"):
        return "Security Lead"
    return LEADS.get(scope_id) or ("Design Lead" if aspect in DESIGN else "Software Architect")


def digests(environ: Mapping[str, str]) -> dict[str, str]:
    """Each lead's own guidelines, compactly: a reviewer is given only what they own."""
    published, lines = _published(environ), {}
    for scope_id in (COMMON, *LANGUAGES, *_frameworks()):
        for aspect in ASPECTS:
            if history := _versions(published, scope_id, aspect):
                items = parse(history[-1])["principles"]
                line = f"{scope_id}/{aspect}@{len(history)}: " + " ".join(f"{n}. {i['text']}" for n, i in enumerate(items, 1))
                lines.setdefault(lead_of(scope_id, aspect), []).append(line)
    found = {lead: "\n".join(text)[:MAX_DIGEST] for lead, text in lines.items()}
    if "Security Lead" in found:
        found["Release Engineer"] = found["Security Lead"]  # builds are theirs too
    return found


def facts(environ: Mapping[str, str]) -> str:
    """Dependencies the indexed repositories declare with more than one constraint, or that are frameworks. Nothing is fetched."""
    wanted = {_key(n) for n in _frameworks()}
    seen: dict[str, dict[str, list[str]]] = {}
    for project in _indexed(environ):
        try:
            rows = operations.project_dependencies(environ, project["id"])["data"]["dependencies"]
        except (IndexStoreError, KeyError, TypeError):
            continue
        for row in rows:
            constraint = row.get("constraint") or row.get("constraint_text") or "any"
            seen.setdefault(row["name"], {}).setdefault(constraint, []).append(project["name"])
    picked = sorted(name for name, by in seen.items() if len(by) > 1 or _key(name.rsplit("/", 1)[-1].removeprefix("nikhi-")) in wanted)
    lines = [f"{name}: " + "; ".join(f"{c} ({', '.join(sorted(set(repos))[:6])})" for c, repos in sorted(seen[name].items())) for name in picked[:MAX_FACTS]]
    return "\n".join(["Declared dependencies from the index (security advisories were NOT checked):", *lines])[:8000]


def review(environ: Mapping[str, str], done: str = "", today: date | None = None) -> dict:
    """When the guidelines were last reviewed and whether a review is due. Nothing runs by itself: the person is warned.

    `done` is the publish task whose changes were applied, so they are never applied twice.
    """
    today = today or date.today()
    path = data_directory(environ) / "guideline_review.json"
    if done:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"reviewed": today.isoformat(), "task": done}) + "\n", encoding="utf-8")
    text = _text(path)
    saved = json.loads(text) if text else {}
    last = saved.get("reviewed", "")
    return {"reviewed": last, "task": saved.get("task", ""), "due": not last or (today - date.fromisoformat(last)).days > REVIEW_DAYS,
            "digests": digests(environ), "facts": facts(environ)}


def amend(environ: Mapping[str, str], changes: object) -> dict:
    """The review's decisions, applied to the latest versions. A change names only what differs, so nothing else can be lost.

    Each is `{scope, aspect, add: [{text, check}], replace: [{number, text, check}], remove: [number]}`.
    """
    if not isinstance(changes, list) or len(changes) > 100:
        raise _fail("changes are a list of at most 100")
    applied, refused = [], []
    for change in changes:
        try:
            scope_id, aspect = str(change["scope"]), str(change["aspect"])
            _scope([{"id": s} for s in (COMMON, *LANGUAGES, *_frameworks())], scope_id)
            history = _versions(_published(environ), scope_id, aspect)
            fields = parse(history[-1]) if history else {"intent": "", "principles": [], "good": "", "bad": ""}
            items = list(fields["principles"])
            for new in change.get("replace", []):
                index = int(new["number"]) - 1
                if not 0 <= index < len(items):
                    raise _fail("no such principle number")
                items[index] = {**items[index], "text": new["text"], "check": new["check"]}
            gone = {int(n) - 1 for n in change.get("remove", [])}
            items = [item for i, item in enumerate(items) if i not in gone]
            items += [{"text": new["text"], "check": new["check"]} for new in change.get("add", [])]
            save(environ, scope_id, aspect, {**fields, "principles": items}, _hash(history[-1] if history else ""))
            applied.append(f"{scope_id}/{aspect}")
        except (IndexStoreError, KeyError, TypeError, ValueError, AttributeError) as error:
            name = f"{change.get('scope')}/{change.get('aspect')}" if isinstance(change, dict) else "?"
            refused.append(f"{name}: {str(error).split(': ', 1)[-1]}")
    return {"applied": applied, "refused": refused}


def status(item: dict, ran: bool, failed: bool, incomplete: bool) -> str:
    """One principle's result. Only a rule that covers it, ran and found nothing is a pass."""
    if failed:
        return "fail"
    if not ran:
        return "needs review" if item["check"] == "judgement" else "not checked"
    return "needs review" if incomplete or item["partly"] or item["check"] == "judgement" else "pass"


def audit(environ: Mapping[str, str], project_id: str, aspect: str = "") -> dict:
    """A repository against the guideline versions that bind it, one aspect or all. Code rules decide what they can."""
    if aspect and aspect not in ASPECTS:
        raise _fail("no such aspect")
    checkout = delivery._checkout(environ, project_id)  # noqa: SLF001
    if not checkout:
        raise _fail("the repository has no folder on this machine")
    scopes = _all(environ)
    target = next((s for s in scopes if s["repo"] == project_id), None)
    if not target:
        raise _fail("not an indexed repository")
    chain = [*_binding(environ, scopes, target), target]
    binding = {s["id"]: s["name"] for s in chain}

    folders, rules = _rules(environ, chain)
    report = conformance.check(checkout, folders) if folders else {"findings": [], "notChecked": [], "skipped": [], "truncated": False}
    idle, incomplete = set(report["notChecked"]), bool(report["skipped"] or report["truncated"])

    published, results, unlocked = _published(environ), [], []
    moved = None
    if target["layer"] == "product":  # the first audit takes each binding guideline at its latest version
        pins = _pins(environ)
        first = pins.setdefault(project_id, {})
        for name in ASPECTS:
            for source_id in binding:
                if history := _versions(published, source_id, name):
                    first.setdefault(f"{source_id}/{name}", len(history))
        store = data_directory(environ) / "adoption.json"
        store.parent.mkdir(parents=True, exist_ok=True)
        store.write_text(json.dumps(pins, indent=1, sort_keys=True) + "\n", encoding="utf-8")
        approved = adopted(environ, project_id)
        moved = first | {key: max(first.get(key, 1), number) for key, number in approved.items()}
    for name in [aspect] if aspect else ASPECTS:
        found = [(source, fields) for source_id, source in binding.items() if (fields := _binding_fields(published, moved, source_id, name))]
        if not found:
            unlocked.append(name)
        for source, fields in found:
            principles = []
            for number, item in enumerate(fields["principles"], 1):
                rule = item["rule"] if any(f"{r['framework']}/{r['rule']}" == item["rule"] for r in rules) else ""
                hits = [f for f in report["findings"] if f"{f['framework']}/{f['rule']}" == rule]
                principles.append({**item, "number": number, "status": status(item, bool(rule) and rule not in idle, bool(hits), incomplete),
                                   "findings": [{"location": h["location"], "evidence": h["evidence"], "title": h["title"]} for h in hits[:20]],
                                   "total": len(hits)})
            results.append({"aspect": name, "source": source, "version": fields["version"], "latest": fields["latest"], "principles": principles})
    return {"repository": checkout, "results": results, "unlocked": unlocked, "skipped": report["skipped"], "truncated": report["truncated"]}
