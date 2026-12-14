"""Which stacks and frameworks a repository's manifests show. The rules are data (`data/stacks.json`). Pure functions, no I/O."""
from __future__ import annotations

import json
import posixpath
import re
import tomllib

NPM_SECTIONS = ("dependencies", "devDependencies", "peerDependencies")


def python_name(requirement: str) -> str:
    """`Crew_AI[tools] >= 1` -> `crew-ai`."""
    found = re.match(r"\s*([A-Za-z0-9][A-Za-z0-9._-]*)", requirement)
    return re.sub(r"[-_.]+", "-", found[1]).lower() if found else ""


def facts(files: dict[str, str]) -> tuple[dict[str, str], dict[str, str], list[str], list[str]]:
    """(npm dependency -> manifest, python dependency -> manifest, manifests with console scripts, manifests that could not be read)."""
    npm, python, scripts, broken = {}, {}, [], []
    for path, text in sorted(files.items()):
        name = posixpath.basename(path)
        try:
            if name == "package.json":
                data = json.loads(text)
                for section in NPM_SECTIONS:
                    for dependency in data.get(section) or {}:
                        npm.setdefault(str(dependency).lower(), path)
            elif name == "pyproject.toml":
                project = tomllib.loads(text).get("project") or {}
                for requirement in project.get("dependencies") or []:
                    python.setdefault(python_name(str(requirement)), path)
                if project.get("scripts"):
                    scripts.append(path)
        except (ValueError, TypeError, AttributeError, RecursionError):
            broken.append(path)
    return npm, python, scripts, broken


def own_names(files: dict[str, str]) -> set[str]:
    """The package names the repository's top-level manifests publish."""
    names = set()
    for path in ("package.json", "pyproject.toml"):
        try:
            if path in files:
                data = json.loads(files[path]) if path.endswith("json") else tomllib.loads(files[path]).get("project") or {}
                names.add(str(data.get("name") or "").lower())
        except (ValueError, TypeError, AttributeError, RecursionError):
            continue
    return names


def detect(files: dict[str, str], rules: dict) -> dict:
    """`files` holds the manifests (and marker files) by repository path."""
    npm, python, scripts, broken = facts(files)

    def evidence(rule: dict) -> list[str]:
        found = [f"{d} in {npm[d]}" for d in rule.get("npm", []) if d in npm]
        found += [f"{d} in {python[d]}" for d in rule.get("python", []) if d in python]
        found += [p for p in sorted(files) if posixpath.basename(p) in rule.get("files", [])]
        if rule.get("scripts"):
            found += [f"console script in {p}" for p in scripts]
        return found

    stacks = {rule["name"]: found for rule in rules["stacks"] if (found := evidence(rule))}
    for rule in rules["stacks"]:
        if rule.get("unless") in stacks:
            stacks.pop(rule["name"], None)
    frameworks = {name: found for name, rule in rules["frameworks"].items() if (found := evidence(rule))}
    published = own_names(files)
    itself = next((name for name, rule in rules["frameworks"].items() if published & {*rule.get("npm", []), *rule.get("python", [])}), None)
    frameworks.pop(itself, None)  # a framework does not use itself
    return {"stacks": stacks, "frameworks": frameworks, "framework": itself, "unreadable": broken}
