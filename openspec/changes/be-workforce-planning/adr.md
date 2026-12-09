# Architecture Decision Record: be-workforce-planning

## 1. Decision Status

- **Status:** Proposed
- **Date:** 2026-12-09
- **OpenSpec Change ID:** `be-workforce-planning`
- **Decision owners:** Vyasa owner
- **Related artifacts:** `proposal.md`, `design.md`, `specs/workforce-planning/spec.md`

## 2. Decision Checkpoint

- [ ] New decision required
- [x] Existing decision applies
- [ ] No new ADR required

### Rationale

Two durable decisions are recorded in the knowledge bundle and govern this change:

- `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md` — a plan blocks on a missing or ambiguous role and never guesses or auto-creates.
- `knowledge/decisions/workforce-starts-are-idempotent.md` — a request key over the workspace, scope, workflow, version and name makes a repeat start return the existing project.

The approval gate reuses `knowledge/decisions/rule-approval-is-bound-to-one-version.md`; preview and start are separate per `knowledge/decisions/explicit-operations-are-separate-actions.md`. The remaining choices follow the rules plan/start pattern.

## 3. Consequences

- A scope needs active employees before its workflow can start; this is intended onboarding, not a failure.
- The project name is part of the identity, so two projects of the same workflow need different names.
- A workflow change produces a different request key, so starting the same name again can create a new project; this is deliberate because the work changed.
- Plans are stored consent records and can remain unused; they are small and can be pruned later.

## 4. Implementation Guidance

- Resolve assignments before writing anything; return gaps instead of errors in the plan.
- Recheck the workflow hash at start, not only at plan.
- Create the project and tasks in one transaction; map step keys to task ids before inserting dependencies.
- Use the unique request key, not the plan id alone, for idempotency.
- Never write a repository, start an agent, or assemble a brief in this change.

## 5. Validation and Review

- **Validation approach:** unit, integration, persistence and contract tests for every scenario.
- **Required evidence:** pytest output, repeat-start assertion, dependency assertion, `openspec validate --strict`.
- **Review trigger:** a need to run tasks automatically, to auto-assign an employee, or to make a project non-idempotent.
