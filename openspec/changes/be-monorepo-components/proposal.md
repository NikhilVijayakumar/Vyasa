# Change Proposal: be-monorepo-components

- **Change ID:** `be-monorepo-components` — branch `feature/be-monorepo-components` (roadmap phase P1)

## Why

A Git folder that holds several components, such as an Electron front end in `UI/` and a Python back end in `CLI/`, is already **one** repository: a project is a boundary and discovery never splits it. But its stack is read only from manifests at the checkout root, so such a repository shows no technology at all (Vyasa itself reads as empty: `CLI/pyproject.toml` and `UI/package.json` are counted but never read). The stack of a monorepo is the union of its components.

## What Changes

- **framework-detection** (modified): manifests of **components** (supported manifests up to three folders below the root, outside test, example, fixture, documentation and vendor folders, at most 20 per checkout) are read under the same strict rules, **for technology detection only**. Their dependencies are not stored as the repository's dependencies and their package names are not declared names, so relationships between projects are unchanged. Manifests beyond those limits are still counted as nested and not parsed.
- **repo-analysis-facts** (modified): each row gains `components`: the folders that hold a manifest, with their ecosystems (the root is `.`).
- Migration `0017`: table `checkout_components` (folder, ecosystem, status) on the observation.
- The repository stays one project with one identity; facts remain one row per repository.
- Excluded: splitting a monorepo into several projects, workspace-member expansion, storing component dependencies, per-component facts such as file counts.

## Knowledge References

- `knowledge/concepts/repository-analysis-facts.md` (updated: components), `untrusted-content.md`, `deterministic-extraction.md`

## Risks

- A fixture or sample folder that is not a real component adds technologies: the excluded folder names and the 20 and depth limits bound it; evidence (which manifest) is reported.
- More files read per scan: at most 20 manifests of at most 1 MiB each.
- The earlier requirement stated that nested manifests declare no technology; this change reverses that on purpose.

## Open Questions

None blocking.
