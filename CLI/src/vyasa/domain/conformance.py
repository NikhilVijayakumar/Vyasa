"""Framework conformance rules: validation and evaluation over (path, text) pairs. Pure functions, no I/O."""
from __future__ import annotations

import posixpath
import re

from vyasa.domain.codegraph import cycles
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.rules import SEVERITIES

MAX_FINDINGS = 500
GRAPH_KINDS = ("forbid-import", "no-cycles")
KINDS = ("forbid", "require", "same-keys", *GRAPH_KINDS)


def glob_regex(glob: str) -> re.Pattern:
    """`**/` is any number of folders, `*` and `?` stay within one."""
    parts = re.split(r"(\*\*/|\*\*|\*|\?)", glob)
    table = {"**/": "(?:.*/)?", "**": ".*", "*": "[^/]*", "?": "[^/]"}
    return re.compile("".join(table.get(part, re.escape(part)) for part in parts) + r"\Z")


def validate_rules(data: object) -> list[dict]:
    """The rules of one framework file, compiled, or INVALID_INPUT naming the problem."""
    try:
        framework, rules = data["framework"], data["rules"]
        clean = []
        for rule in rules:
            kind, severity = rule["kind"], rule["severity"]
            if kind not in KINDS or severity not in SEVERITIES:
                raise ValueError(f"unknown kind or severity in rule {rule['id']}")
            item = {"framework": str(framework), "rule": str(rule["id"]), "kind": kind, "severity": severity,
                    "title": str(rule["title"]), "recommendation": str(rule["recommendation"]), "aspect": str(rule.get("aspect", "")),
                    "principle": int(rule.get("principle", 0)), "partial": bool(rule.get("partial", False))}
            if kind == "forbid-import":
                item["from"] = [glob_regex(glob) for glob in rule["from"]]
                item["to"] = [glob_regex(glob) for glob in rule["to"]]
            elif kind == "no-cycles":
                item["include"] = [glob_regex(glob) for glob in rule.get("include", ["**"])]
            elif kind == "require":
                item["path"] = str(rule["path"])
            else:
                item["pattern"] = re.compile(rule["pattern"])
                item["include"] = [glob_regex(glob) for glob in rule["include"]]
                item["exclude"] = [glob_regex(glob) for glob in rule.get("exclude", [])]
                if kind == "same-keys" and item["pattern"].groups != 1:
                    raise ValueError(f"rule {rule['id']} needs exactly one group in its pattern")
            clean.append(item)
        return clean
    except (KeyError, TypeError, ValueError, re.error) as error:
        raise IndexStoreError(INVALID_INPUT, f"invalid conformance rules: {error}") from error


def local(path: str, roots) -> str:
    """The path inside its own package: `UI/src/a.ts` is `src/a.ts` when `UI` holds a manifest. Rules are written against a package."""
    best = max((root for root in roots if path.startswith(root + "/")), key=len, default="")
    return path[len(best) + 1:] if best else path


def matches(rule: dict, path: str, roots=()) -> bool:
    inside = local(path, roots)
    return (rule["kind"] in ("forbid", "same-keys") and any(glob.match(inside) for glob in rule["include"])
            and not any(glob.match(inside) for glob in rule["exclude"]))


def _finding(rule: dict, location: str, evidence: str) -> dict:
    keys = ("framework", "rule", "severity", "title", "recommendation", "aspect", "principle")
    return {**{key: rule[key] for key in keys}, "location": location, "evidence": evidence[:200]}


def evaluate(rules: list[dict], files: dict[str, str], exists, roots=()) -> list[dict]:
    """`files` maps repository-relative paths to text; `exists` answers for required paths."""
    findings = []
    for rule in rules:
        if rule["kind"] in GRAPH_KINDS:
            continue
        if rule["kind"] == "require":
            if not exists(rule["path"]):
                findings.append(_finding(rule, rule["path"], "missing"))
            continue
        selected = [path for path in sorted(files) if matches(rule, path, roots)]
        if rule["kind"] == "forbid":
            for path in selected:
                for number, line in enumerate(files[path].splitlines(), 1):
                    if rule["pattern"].search(line):
                        findings.append(_finding(rule, f"{path}:{number}", line.strip()))
            continue
        folders: dict[str, dict[str, set]] = {}
        for path in selected:
            keys = {m.group(1) for line in files[path].splitlines() if (m := rule["pattern"].search(line))}
            if keys:  # a file without keys (an index module) is not a language file
                folders.setdefault(posixpath.dirname(path), {})[path] = keys
        for group in folders.values():
            every = set().union(*group.values())
            for path, keys in group.items():
                if missing := sorted(every - keys):
                    findings.append(_finding(rule, path, "missing: " + ", ".join(missing)))
    return findings


def evaluate_graph(rules: list[dict], graph, roots=()) -> list[dict]:
    """The rules about which file imports which."""
    def among(globs: list, path: str) -> bool:
        return any(glob.match(local(path, roots)) for glob in globs)

    findings = []
    for rule in rules:
        if rule["kind"] == "forbid-import":
            for source, target, data in sorted(graph.edges(data=True)):
                if among(rule["from"], source) and among(rule["to"], target):
                    findings.append(_finding(rule, f"{source}:{data['line']}", f"imports {target}"))
        elif rule["kind"] == "no-cycles":
            for group in cycles(graph):
                if any(among(rule["include"], path) for path in group):
                    findings.append(_finding(rule, group[0], "import cycle: " + ", ".join(group)))
    return findings


def not_checked(rules: list[dict], paths: list[str], roots=()) -> list[str]:
    """Rules no file of the repository falls under: they say nothing about it, which is not a pass."""
    def any_of(globs: list) -> bool:
        return any(glob.match(local(path, roots)) for glob in globs for path in paths)

    idle = []
    for rule in rules:
        scopes = {"require": [], "forbid-import": ["from", "to"]}.get(rule["kind"], ["include"])
        if not all(any_of(rule[key]) for key in scopes):
            idle.append(f"{rule['framework']}/{rule['rule']}")
    return idle
