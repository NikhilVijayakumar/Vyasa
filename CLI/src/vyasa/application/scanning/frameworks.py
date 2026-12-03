"""The technology registry and the technologies a set of parsed manifests declares."""

from __future__ import annotations

import json
import os
from collections import Counter, defaultdict
from collections.abc import Callable, Iterable
from fnmatch import fnmatchcase
from pathlib import Path

from vyasa.adapters.filesystem.manifest_reader import READ, ManifestRead, read_manifest

from vyasa.domain.frameworks import (
    DEPENDENCY,
    MAX_COMPONENT_DEPTH,
    MAX_COMPONENTS,
    NON_COMPONENT_DIRS,
    ComponentResult,
    ENTRY_ECOSYSTEMS,
    FILE,
    KEY,
    MANIFEST_LIMIT,
    MAX_DEPENDENCIES,
    MALFORMED,
    PARSED,
    PROJECT,
    UNREADABLE,
    FrameworkReport,
    ManifestParseError,
    ManifestResult,
    RegistryError,
    TechnologyEntry,
    TechnologyFound,
    TechnologyRegistry,
    normalize,
)
from vyasa.domain.manifests import ecosystem_of, parse_manifest


def _file_spec(spec: str) -> bool:
    """A project file name: an exact root name, a root ``*.ext`` pattern, or one fixed relative path (no wildcard in a path)."""
    if "\\" in spec or spec.startswith("/") or ".." in spec.split("/"):
        return False
    return ("*" not in spec) if "/" in spec else bool(spec.strip())


def _text(value: object, field: str, source: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise RegistryError(f"{source}: '{field}' must be a non-empty string")
    return value


def load_registry(path: Path | str) -> TechnologyRegistry:
    """Load and validate the technology registry."""
    source = str(path)
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise RegistryError(f"{source}: cannot be read as JSON ({error})") from error
    if not isinstance(data, dict):
        raise RegistryError(f"{source}: must be a JSON object")
    version = data.get("version")
    if isinstance(version, bool) or not isinstance(version, int) or version < 1:
        raise RegistryError(f"{source}: 'version' must be an integer of at least 1")
    listed = data.get("technologies")
    if not isinstance(listed, list):
        raise RegistryError(f"{source}: 'technologies' must be a list")
    declared = data.get("categories")
    if not isinstance(declared, dict) or not all(isinstance(c, dict) and isinstance(c.get("stack"), bool) for c in declared.values()):
        raise RegistryError(f"{source}: 'categories' must map each category to an object with a boolean 'stack'")
    categories = {name: info["stack"] for name, info in declared.items()}
    entries: list[TechnologyEntry] = []
    keys: set[str] = set()
    claimed: dict[tuple[str, str], str] = {}
    for item in listed:
        if not isinstance(item, dict):
            raise RegistryError(f"{source}: each technology must be an object")
        key = _text(item.get("key"), "key", source)
        if not KEY.match(key):
            raise RegistryError(f"{source}: invalid key {key!r}")
        if key in keys:
            raise RegistryError(f"{source}: duplicate key {key!r}")
        keys.add(key)
        ecosystem = item.get("ecosystem")
        if not isinstance(ecosystem, str) or ecosystem not in ENTRY_ECOSYSTEMS:
            raise RegistryError(f"{source}: {key!r} has an unknown ecosystem {ecosystem!r}")
        dependencies = item.get("dependencies", [])
        files = item.get("files", [])
        if not isinstance(dependencies, list) or not all(isinstance(d, str) and d for d in dependencies):
            raise RegistryError(f"{source}: {key!r} has an invalid list of 'dependencies'")
        if not isinstance(files, list) or not all(isinstance(f, str) and _file_spec(f) for f in files):
            raise RegistryError(f"{source}: {key!r} has an invalid list of 'files'")
        if not dependencies and not files:
            raise RegistryError(f"{source}: {key!r} needs 'dependencies' or 'files'")
        if ecosystem == PROJECT and dependencies:
            raise RegistryError(f"{source}: {key!r} is a project entry and cannot list dependencies")
        if ecosystem != PROJECT and not dependencies:
            raise RegistryError(f"{source}: {key!r} needs a non-empty list of 'dependencies'")
        names = frozenset(normalize(ecosystem, d) for d in dependencies)
        for name in names:
            if (ecosystem, name) in claimed:
                raise RegistryError(f"{source}: dependency {name!r} is claimed by {claimed[(ecosystem, name)]!r} and {key!r}")
            claimed[(ecosystem, name)] = key
        category = _text(item.get("category"), "category", source)
        if category not in categories:
            raise RegistryError(f"{source}: {key!r} has a category {category!r} that is not declared in 'categories'")
        entries.append(TechnologyEntry(key, _text(item.get("name"), "name", source), category, ecosystem, names, tuple(files), categories[category]))
    ubiquitous = data.get("ubiquitous", [])
    if not isinstance(ubiquitous, list) or not all(isinstance(k, str) and k in keys for k in ubiquitous):
        raise RegistryError(f"{source}: 'ubiquitous' must list keys that exist")
    return TechnologyRegistry(version, tuple(entries), frozenset(ubiquitous), frozenset(categories))


def default_registry() -> TechnologyRegistry:
    """The registry shipped with the package."""
    return load_registry(Path(__file__).resolve().parents[2] / "data" / "technologies.json")


def technologies_of(manifests: tuple[ManifestResult, ...], registry: TechnologyRegistry) -> tuple[TechnologyFound, ...]:
    """Technologies declared by parsed manifests: one per key, with the scopes and manifests that declared it."""
    scopes: dict[str, set[str]] = defaultdict(set)
    sources: dict[str, set[str]] = defaultdict(set)
    for manifest in manifests:
        if manifest.status != PARSED:
            continue
        for dependency in manifest.dependencies:
            key = registry.key_for(manifest.ecosystem, dependency.name)
            if key:
                scopes[key].add(dependency.scope)
                sources[key].add(manifest.path)
    return tuple(TechnologyFound(k, tuple(sorted(scopes[k])), tuple(sorted(sources[k]))) for k in sorted(scopes))


def technologies_of_files(files: Iterable[str], registry: TechnologyRegistry) -> tuple[TechnologyFound, ...]:
    """Technologies whose project file is among the walk's relative paths, from names only: nothing is opened.

    An exact name or ``*.ext`` pattern matches only at the checkout root; a fixed relative path matches that path.
    """
    paths = [p for p in files]
    found: list[TechnologyFound] = []
    for entry in registry.file_entries():
        hits = sorted({p for p in paths for spec in entry.files if _file_match(spec, p)})
        if hits:
            found.append(TechnologyFound(entry.key, (), tuple(hits[:5]), FILE))
    return tuple(found)


def _file_match(spec: str, path: str) -> bool:
    if "/" in spec:
        return path.casefold() == spec.casefold()
    parent, _, name = path.rpartition("/")
    return not parent and fnmatchcase(name.casefold(), spec.casefold())


def merge_technologies(by_dependency: tuple[TechnologyFound, ...], by_file: tuple[TechnologyFound, ...]) -> tuple[TechnologyFound, ...]:
    """One entry per key. A technology found both ways keeps the dependency evidence and gains the file path."""
    merged = {t.key: t for t in by_dependency}
    for t in by_file:
        have = merged.get(t.key)
        merged[t.key] = t if have is None else TechnologyFound(have.key, tuple(sorted({*have.scopes, *t.scopes})), tuple(sorted({*have.manifests, *t.manifests})), DEPENDENCY)
    return tuple(merged[k] for k in sorted(merged))


def _manifest(root: Path | str, name: str, ecosystem: str, limit: int, reader: Callable[..., ManifestRead]) -> ManifestResult:
    """Read and parse one root manifest. Whatever goes wrong becomes a status with a fixed reason; no text is kept."""
    try:
        read = reader(root, name, limit)
    except Exception:  # one unreadable file must not stop the others
        return ManifestResult(name, ecosystem, UNREADABLE, "io", (), 0, 0, False)
    if read.status != READ or read.text is None:
        return ManifestResult(name, ecosystem, read.status, read.reason, (), 0, 0, False)
    try:
        parsed = parse_manifest(name, read.text)
    except ManifestParseError as error:
        return ManifestResult(name, ecosystem, MALFORMED, error.reason, (), 0, 0, False)
    except Exception:
        return ManifestResult(name, ecosystem, MALFORMED, "structure", (), 0, 0, False)
    dependencies = tuple(sorted(parsed.dependencies, key=lambda d: (d.name, d.scope)))
    return ManifestResult(name, ecosystem, PARSED, None, dependencies, len(dependencies), parsed.skipped, parsed.workspace, parsed.declared_name)


def component_candidates(files: Iterable[str]) -> tuple[list[str], dict[str, int]]:
    """Component manifests to read, nearest the root first (then by path), and the per-ecosystem count of every other nested manifest."""
    candidates: list[tuple[int, str, str]] = []
    left: Counter[str] = Counter()
    for path in files:
        parent, _, name = path.rpartition("/")
        ecosystem = ecosystem_of(name)
        if ecosystem is None or not parent:
            continue
        folders = parent.split("/")
        if len(folders) <= MAX_COMPONENT_DEPTH and not any(f.startswith(".") or f.casefold() in NON_COMPONENT_DIRS for f in folders):
            candidates.append((len(folders), path, ecosystem))
        else:
            left[ecosystem] += 1
    candidates.sort()
    for _, _, ecosystem in candidates[MAX_COMPONENTS:]:
        left[ecosystem] += 1
    return [path for _, path, _ in candidates[:MAX_COMPONENTS]], dict(left)


def _component(root: Path | str, path: str, limit: int, reader: Callable[..., ManifestRead]) -> ManifestResult:
    """Read one component manifest like a root one, refusing a path below a linked folder."""
    folder, _, name = path.rpartition("/")
    base = os.fspath(root)
    current = base
    for part in folder.split("/"):
        current = os.path.join(current, part)
        if os.path.islink(current) or os.path.isjunction(current):
            return ManifestResult(path, ecosystem_of(name) or "", UNREADABLE, "link", (), 0, 0, False)
    result = _manifest(current, name, ecosystem_of(name) or "", limit, reader)
    return ManifestResult(path, result.ecosystem, result.status, result.reason, result.dependencies, result.total_dependencies, result.skipped, result.workspace)


def detect_frameworks(
    root: Path | str,
    files: Iterable[str],
    stopped_by: str | None,
    registry: TechnologyRegistry,
    limit: int = MANIFEST_LIMIT,
    reader: Callable[..., ManifestRead] = read_manifest,
) -> FrameworkReport:
    """Technologies declared by the supported manifests among the walk's relative file paths.

    Only files directly in the checkout root are read; supported names below it are counted and left alone.
    """
    files = list(files)
    root_names: list[tuple[str, str]] = []
    for path in files:
        parent, _, name = path.rpartition("/")
        ecosystem = ecosystem_of(name)
        if ecosystem is not None and not parent:
            root_names.append((name, ecosystem))
    picked, nested = component_candidates(files)
    results = tuple(_manifest(root, name, ecosystem, limit, reader) for name, ecosystem in sorted(root_names))
    components = tuple(_component(root, path, limit, reader) for path in picked)
    # every dependency of the root manifests, plus the technologies (only) of the components, before the storage cap
    technologies = merge_technologies(merge_technologies(technologies_of(results, registry), technologies_of(components, registry)),
                                      technologies_of_files(files, registry))
    capped = tuple(
        ManifestResult(m.path, m.ecosystem, m.status, m.reason, m.dependencies[:MAX_DEPENDENCIES], m.total_dependencies, m.skipped, m.workspace, m.declared_name)
        for m in results
    )
    found = tuple(ComponentResult(c.path, c.ecosystem, c.status, c.reason) for c in components)
    return FrameworkReport(capped, tuple(sorted(nested.items())), technologies, registry.version, stopped_by, found)
