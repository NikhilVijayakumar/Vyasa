"""The code graph of a repository and the impact of changing files in it. Read-only."""
from __future__ import annotations

import json
import re
from pathlib import Path

from vyasa.application.repository_files import read_files
from vyasa.domain import codegraph
from vyasa.domain.index import INVALID_INPUT, IndexStoreError

_TSCONFIG = re.compile(r"(^|/)tsconfig[^/]*\.json$")


def aliases_of(configs: dict[str, str]) -> dict[str, str]:
    """`paths` of every tsconfig that is plain JSON, as prefix -> folder from the repository root."""
    found: dict[str, str] = {}
    for path, text in configs.items():
        try:
            options = json.loads(text)["compilerOptions"]
            folder = Path(path).parent / options.get("baseUrl", ".")
            for alias, targets in options["paths"].items():
                if alias.endswith("*") and targets[0].endswith("*"):
                    target = (folder / targets[0][:-1]).as_posix()
                    found[alias[:-1]] = target.removeprefix("./").rstrip("/") + "/"
        except (ValueError, KeyError, TypeError, IndexError, AttributeError):
            continue  # ponytail: a tsconfig with comments or `extends` is skipped; its aliased imports are then not linked
    return found


def load(repository: str):
    """(graph, files that could not be read or parsed)."""
    root = Path(repository)
    if not root.is_dir():
        raise IndexStoreError(INVALID_INPUT, f"not a folder: {repository}")
    files, skipped = read_files(root, lambda p: p.endswith(codegraph.CODE_SUFFIXES) or bool(_TSCONFIG.search(p)))
    configs = {p: files.pop(p) for p in list(files) if _TSCONFIG.search(p)}
    graph, unparsed = codegraph.build(files, aliases_of(configs))
    return graph, sorted([*skipped, *unparsed])


def report(repository: str, targets: list[str]) -> dict:
    graph, skipped = load(repository)
    impact = {}
    for target in targets:
        if target not in graph:
            raise IndexStoreError(INVALID_INPUT, f"not a source file of the repository: {target}")
        impact[target] = codegraph.impact(graph, target)
    cycles = codegraph.cycles(graph)
    return {"files": graph.number_of_nodes(), "imports": graph.number_of_edges(), "cycles": cycles[:codegraph.MAX_ITEMS], "cycleCount": len(cycles),
            "mostDepended": codegraph.most_depended(graph)[:10], "impact": impact, "skipped": skipped}
