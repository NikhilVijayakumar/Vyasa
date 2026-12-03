# Interface and Data Contract: be-monorepo-components

- **OpenSpec Change ID:** `be-monorepo-components`
- **Related:** `proposal.md`, `specs/`, `design.md`

## 1. Interface Surface

| Operation | Change |
|---|---|
| `analysis.repos` / `query analysis` | Rows gain `components`: list of `{path, ecosystems[]}` (at most 20, ordered by path; the root is `.`). |
| `project.get` frameworks and checkout evidence | Gains `components` with `{path, ecosystem, status, reason}`; technologies from components name their manifest path. |

## 2. Error Model

No new errors.

## 3. Trust Boundary

Component manifests are untrusted files read with the existing strict reader (regular, not a link, at most 1 MiB, strict UTF-8, nothing executed), additionally refusing a path below a linked folder. At most 20 are read per checkout. Nothing is returned from them except technology keys, statuses and fixed reason codes. Facts stay machine-local.

## 4. Data Model

Migration `0017_monorepo_components.sql`: `checkout_components (observation_id, path, ecosystem, status, reason, PRIMARY KEY (observation_id, path))` with `status` in `parsed`, `malformed`, `too_large`, `unreadable`, cascade delete with the observation. `path` is the manifest's repository-relative path (for example `UI/package.json`); the component folder is its directory. `checkout_nested_manifests` keeps counting the manifests that were not read.

## 5. Compatibility

Additive. Technologies of old observations are unchanged until the next scan; reads below schema 17 report components from root manifests only. Rollout: backend first.

## 6. Open Questions

None.
