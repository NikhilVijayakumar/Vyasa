"""Read a repository and the rule files of its frameworks. Read-only: nothing is executed and links are not followed."""
from __future__ import annotations

import json
from pathlib import Path

from vyasa.application.codegraph import load
from vyasa.application.repository_files import read_files
from vyasa.domain.conformance import GRAPH_KINDS, MAX_FINDINGS, evaluate, evaluate_graph, matches, not_checked, validate_rules
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

def load_rules(framework: str) -> list[dict]:
    path = Path(framework) / "conformance" / "rules.json"
    try:
        return validate_rules(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError) as error:
        raise IndexStoreError(INVALID_INPUT, f"cannot read {path}: {error}") from error


def check(repository: str, frameworks: list[str]) -> dict:
    root = Path(repository)
    if not root.is_dir():
        raise IndexStoreError(INVALID_INPUT, f"not a folder: {repository}")
    rules = [rule for framework in frameworks for rule in load_rules(framework)]
    needs_graph = any(rule["kind"] in GRAPH_KINDS for rule in rules)
    paths: list[str] = []  # every file seen, to tell a rule that passed from one that had nothing to look at

    manifests, _unread = read_files(root, lambda path: path.rsplit("/", 1)[-1] in ("package.json", "pyproject.toml"))
    roots = [path.rsplit("/", 1)[0] for path in manifests if "/" in path]

    def wanted(path: str) -> bool:
        paths.append(path)
        return any(matches(rule, path, roots) for rule in rules)

    files, skipped = read_files(root, wanted)
    findings = evaluate(rules, files, lambda required: (root / required).exists(), roots)
    if needs_graph:
        graph, unread = load(repository)
        findings += evaluate_graph(rules, graph, roots)
        skipped = sorted({*skipped, *unread})
    return {"findings": findings[:MAX_FINDINGS], "rules": len(rules), "notChecked": not_checked(rules, paths, roots), "skipped": sorted(skipped),
            "truncated": len(findings) > MAX_FINDINGS}
