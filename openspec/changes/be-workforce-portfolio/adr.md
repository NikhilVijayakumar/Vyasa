# Architecture Decision Record: be-workforce-portfolio

## 1. Decision Status

- **Status:** Proposed
- **Date:** 2026-12-09
- **OpenSpec Change ID:** `be-workforce-portfolio`
- **Decision owners:** Vyasa owner
- **Related artifacts:** `proposal.md`, `design.md`, `specs/workforce-portfolio/spec.md`

## 2. Decision Checkpoint

- [x] New decision required
- [ ] Existing decision applies
- [ ] No new ADR required

### Rationale

A durable choice governs this change: the portfolio is a read-only projection derived at read time, not a stored snapshot and not a second project registry. Storing coverage or progress would create a second owner for facts the index and the workforce already own, and rescanning during a query would hide work. The choice is recorded as `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md`.

Existing decisions support it:

- `knowledge/decisions/ownership-based-conflict-resolution.md` — the index remains the owner of project facts.
- `knowledge/decisions/observation-freshness-without-query-time-io.md` — a query reports freshness and never inspects files or refreshes.
- `knowledge/decisions/explicit-operations-are-separate-actions.md` — reading is separate from scanning and writing.

## 3. Consequences

- The report always reflects the current definitions and index at the moment it is read, with no cache to invalidate.
- A large workspace costs joins on every request; indexed grouped queries and bounded lists keep the response predictable.
- A missing link, an uncovered role, an unapproved workflow and a finished task without evidence stay visible instead of being smoothed over.
- The index's freshness is passed through, so a stale index is shown as stale rather than appearing freshly checked.
- No new table or migration is needed, and rollback deletes no stored data because none is added.

## 4. Implementation Guidance

- Compute the portfolio in an application service from existing definitions, employee, planning, brief and index readers; keep partitions and counts in a pure domain helper.
- Open the index read-only and perform no insert, update, delete, file write or `os.replace`.
- Resolve each linked project id through the index; a row with state `missing` is resolved and reported with that state, while no row is a missing link.
- Count coverage from active employees only, and compute workflow status from the current version hash rather than the stored approval alone.
- Treat a finished task as missing evidence only when it is `done` or `blocked` and no submitted run carries an evidence item; distinguish no submitted run from empty evidence.
- Report index freshness and project state; do not invent per-project freshness.
- Cap the scope list and the missing-evidence list, and report truncation truthfully.

## 5. Validation and Review

- **Validation approach:** unit tests for partitions and counts, integration tests for loaders and joins, contract tests for both operations, security tests for path and repository isolation, and snapshot tests for read-only behavior.
- **Required evidence:** pytest output, before-and-after index and data-folder equality, count and gap assertions, freshness assertion, `openspec validate be-workforce-portfolio --strict`.
- **Review trigger:** a need to store a portfolio snapshot, write a project fact, refresh or scan during a query, or claim a freshness value the index does not state.
