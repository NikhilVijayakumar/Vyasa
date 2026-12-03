# Design: be-monorepo-components

## Approach

- `domain/frameworks.py`: `ComponentResult(path, ecosystem, status, reason)`; `FrameworkReport.components`; constants `MAX_COMPONENT_DEPTH = 3`, `MAX_COMPONENTS = 20`, `NON_COMPONENT_DIRS`.
- `application/scanning/frameworks.py` `detect_frameworks`: the walk's relative paths are split into root manifests (as today) and nested ones; a nested manifest is a component candidate when its depth is within the limit and no folder on its path is in `NON_COMPONENT_DIRS`; candidates are ordered by depth then path and the first 20 are parsed with `_manifest(root/dir, basename, ...)` (the reader still refuses separators; the caller refuses a linked folder with `islink` on each parent). `technologies_of` runs on the component results and is merged with the root results (`merge_technologies`); component dependencies are dropped after the technologies are taken. Everything not read is counted into `nested` as before.
- Storage: `_store_frameworks` writes `checkout_components`; `checkout_frameworks` returns them (schema 17 and above).
- Facts: `analysis.list_repos` builds `components` per observation from `checkout_manifests` (root, path without a slash, folder `.`) and `checkout_components` (folder = dirname), grouped by folder with sorted ecosystems.

## Limits

Depth: at most three folders below the root. Count: 20 manifests per checkout, nearest first. Excluded folder names (any case): `tests`, `test`, `__tests__`, `examples`, `example`, `samples`, `fixtures`, `docs`, `doc`, `vendor`, `third_party`, `playground`, `skills`, `worktrees`, and any folder whose name starts with a dot (`.claude`, `.agents`, `.opencode`, `.github`): tooling, not components.

## Decisions

- **One repository stays one project**: nothing in discovery changes; only what is read inside it.
- **Technology detection only**: component dependencies would otherwise mix into `project.dependencies` and create self-relationships between a repository and the package names of its own components.
- **Excluded folder names** instead of a general ignore: they are where fixtures and vendored manifests live; the list is data in one constant.

## Failure handling

A component read failure is a status on that component and never stops others or the scan.

## Security and performance

At most 20 reads of at most 1 MiB; strict reader; no execution; no path or text returned beyond relative manifest paths.

## Verification

pytest: the Electron plus Python monorepo, fixture and depth and count limits, malformed component, link folder refused, dependencies and declared names unchanged, storage round trip, facts `components`, older index, migration, and a real-data check on the Vyasa repository.
