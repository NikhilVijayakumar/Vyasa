# Architecture Decision Record: be-workforce-employees

## 1. Decision Status

- **Status:** Proposed
- **Date:** 2026-12-09
- **OpenSpec Change ID:** `be-workforce-employees`
- **Decision owners:** Vyasa owner
- **Related artifacts:** `proposal.md`, `design.md`, `specs/workforce-employees/spec.md`

## 2. Decision Checkpoint

- [ ] New decision required
- [x] Existing decision applies
- [ ] No new ADR required

### Rationale

This change adds employee records and reuses decisions already recorded in the knowledge bundle:

- `knowledge/decisions/local-workforce-phase.md` — a local AI employee has no login and no company service.
- `knowledge/decisions/workforce-definitions-per-workspace.md` — employees belong to one workspace and one scope.
- `knowledge/decisions/workforce-identifiers-stable.md` — stable id, never reused, including after retirement.

No new architectural choice is introduced: the file format, identifier service and skill library are the ones established by `be-workforce-definitions`.

## 3. Consequences

- Employees add a folder under the scope and no new table; the identifier table gains `employee` rows.
- Reporting is validated by reading the scope's employee files, so scopes are expected to stay small; a much larger roster would need an index later.
- Retirement is one-way in the first release, which protects history and assignment but needs an explicit reactivation action if it is ever required.
- Knowledge paths are accepted only when relative and inside the workspace or data folder; a legitimate external knowledge source would need an explicit allow-list.

## 4. Implementation Guidance

- Use the shared field allow-list so credentials and unknown fields are refused rather than ignored.
- Validate the reporting graph on every save and on read; never trust a hand-edited status.
- Do not read knowledge-path content in this change; only validate the reference.
- Do not delete an employee file or identifier row on retirement.

## 5. Validation and Review

- **Validation approach:** unit, integration, persistence and contract tests for every scenario.
- **Required evidence:** pytest output, id-reuse test, path-escape test, `openspec validate --strict`.
- **Review trigger:** a need for authentication, remote employees, or shared employee records.
