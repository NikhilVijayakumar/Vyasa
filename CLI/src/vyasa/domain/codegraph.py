"""Which file imports which, from source text, and what NetworkX says about it. Pure functions, no I/O; nothing is executed.

ponytail: TypeScript imports are read with a pattern, not the compiler; re-exports through index files appear as two edges and computed
paths are not seen. Move to the compiler API when symbol-level answers are needed.
"""
from __future__ import annotations

import ast
import posixpath
import re
from collections import defaultdict

import networkx as nx

TS_SUFFIXES = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")
CODE_SUFFIXES = (*TS_SUFFIXES, ".py")
MAX_ITEMS = 50

_COMMENTS = re.compile(r"/\*.*?\*/|^\s*//[^\n]*", re.S | re.M)
_IMPORT = re.compile(r"""(?:^\s*(?:import|export)\s+(?P<type>type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](?P<name>[^'"\n]+)['"]""", re.M)


def _resolve_ts(source: str, name: str, files: set[str], aliases: dict[str, str]) -> str | None:
    if name.startswith("."):
        base = posixpath.normpath(posixpath.join(posixpath.dirname(source), name))
    else:
        prefix = next((p for p in sorted(aliases, key=len, reverse=True) if name.startswith(p)), None)
        if prefix is None:
            return None
        base = posixpath.normpath(aliases[prefix] + name[len(prefix):])
    stems = [base, *([posixpath.splitext(base)[0]] if base.endswith(TS_SUFFIXES) else [])]
    for candidate in (c for stem in stems for c in (stem, *(stem + s for s in TS_SUFFIXES), *(f"{stem}/index{s}" for s in TS_SUFFIXES))):
        if candidate in files:
            return candidate
    return None


def _python_modules(files: set[str]) -> dict[str, str]:
    """Every dotted name a file can be imported by, when only one file answers to it (source roots differ between projects)."""
    found: dict[str, set[str]] = defaultdict(set)
    for path in files:
        if not path.endswith(".py"):
            continue
        parts = path[:-3].split("/")
        if parts[-1] == "__init__":
            parts = parts[:-1]
        for start in range(len(parts)):
            found[".".join(parts[start:])].add(path)
    return {name: next(iter(paths)) for name, paths in found.items() if len(paths) == 1}


def _python_imports(source: str, tree: ast.AST, modules: dict[str, str]):
    package = source[:-3].split("/")[:-1]
    typed = {id(n) for block in ast.walk(tree) if isinstance(block, ast.If) and "TYPE_CHECKING" in ast.dump(block.test)
             for statement in block.body for n in ast.walk(statement)}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            names = [[alias.name] for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                head = package[:len(package) - node.level + 1]
                base = ".".join([*head, *([node.module] if node.module else [])])
            else:
                base = node.module or ""
            names = [[f"{base}.{alias.name}".strip("."), base] for alias in node.names]  # a submodule first, else the module
        else:
            continue
        for choices in names:
            target = next((modules[n] for n in choices if n in modules), None)
            if target:
                yield target, node.lineno, id(node) in typed


def build(files: dict[str, str], aliases: dict[str, str]) -> tuple[nx.DiGraph, list[str]]:
    """An edge is `importer -> imported`, with the first line that does it. Also the files that could not be parsed."""
    graph, unparsed, known = nx.DiGraph(), [], set(files)
    graph.add_nodes_from(path for path in files if path.endswith(CODE_SUFFIXES))
    modules = _python_modules(known)

    def add(source: str, target: str, line: int, type_only: bool) -> None:
        if target == source:
            return
        old = graph.get_edge_data(source, target)
        graph.add_edge(source, target, line=old["line"] if old else line, type_only=type_only and (old is None or old["type_only"]))

    for path, text in sorted(files.items()):
        if path.endswith(".py"):
            try:
                tree = ast.parse(text)
            except (SyntaxError, ValueError, RecursionError):
                unparsed.append(path)
                continue
            for target, line, type_only in _python_imports(path, tree, modules):
                add(path, target, line, type_only)
        elif path.endswith(TS_SUFFIXES):
            code = _COMMENTS.sub(lambda m: "\n" * m.group(0).count("\n"), text)  # keeps line numbers
            for match in _IMPORT.finditer(code):
                target = _resolve_ts(path, match["name"], known, aliases)
                if target:
                    add(path, target, code.count("\n", 0, match.start("name")) + 1, bool(match["type"]))
    return graph, unparsed


def cycles(graph: nx.DiGraph) -> list[list[str]]:
    """Groups of files that import each other at run time, largest first."""
    runtime = nx.DiGraph((a, b) for a, b, data in graph.edges(data=True) if not data["type_only"])
    return sorted((sorted(c) for c in nx.strongly_connected_components(runtime) if len(c) > 1), key=lambda c: (-len(c), c))


def impact(graph: nx.DiGraph, target: str) -> list[dict]:
    """Every file that imports `target`, directly or through others, nearest first."""
    distance = nx.single_source_shortest_path_length(graph.reverse(copy=False), target)
    return [{"path": path, "distance": d} for path, d in sorted(distance.items(), key=lambda x: (x[1], x[0])) if d]


def most_depended(graph: nx.DiGraph) -> list[dict]:
    top = sorted(((path, n) for path, n in graph.in_degree() if n), key=lambda x: (-x[1], x[0]))
    return [{"path": path, "importers": n} for path, n in top[:MAX_ITEMS]]
