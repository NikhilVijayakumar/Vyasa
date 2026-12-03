# Tasks: be-project-checkouts-action

Knowledge reference: `knowledge/decisions/local-paths-omitted-by-default.md`.

## Prerequisites

- [ ] 1.1 Confirm the open question (all checkouts with their state) with the owner.

## Vertical slices

- [x] 2.1 `get_project_checkouts` in the query layer and the action `project.checkouts`; tests for a project with two checkouts, unknown project, invalid identifier, no checkouts.
- [x] 2.2 The path-free test: a sentinel path in the fixture is absent from every other action's result.
- [x] 2.3 Add `project.checkouts` to the action tables in `docs/cli-queries.md` and the UI allowlist notes.

## Verification and closeout

- [ ] 3.1 Backend suite, `adhara verify --strict` (baseline unchanged), `openspec validate be-project-checkouts-action --strict`.
- [ ] 3.2 neat-freak closeout.
