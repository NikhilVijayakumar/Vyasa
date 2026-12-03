# Tasks: be-project-code-docs-filters

## Vertical slices

- [x] 1.1 `has_code` and `has_documentation` in `search_projects` and the action's fields; tests for true, false, combined, unknown and partial counts, and invalid values.
- [x] 1.2 Add the two fields to `docs/cli-queries.md`.

## Verification and closeout

- [x] 2.1 Backend suite passes (1197 passed). Not run: `adhara verify --strict`.
- [ ] 2.2 `openspec validate be-project-code-docs-filters --strict`; neat-freak closeout and archive.
