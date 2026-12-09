# Implementation Tasks: be-workforce-planning

- **OpenSpec Change ID:** `be-workforce-planning`
- **Status:** Not Started
- **Related artifacts:** `proposal.md`, `specs/workforce-planning/spec.md`, `design.md`, `api-contract.md`, `adr.md`
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`

## Task Planning Rules

- One vertical slice at a time, with tests and evidence.
- Follow Red-Green-Refactor.
- Preview and start stay separate; a plan writes nothing but its own plan row.
- Never guess an assignee or auto-create an employee.
- No runs, briefs, evidence, time or token records, UI, or repository writes.

---

## 1. Preparation and Baseline

- [ ] 1.1 Review the proposal, specification, contract, design and ADR checkpoint.
- [ ] 1.2 Confirm `be-workforce-definitions` and `be-workforce-employees` are implemented.
- [ ] 1.3 Inspect `application/operations.py`, `__main__.py`, the definitions and employee services, and the SQLite index layer.
- [ ] 1.4 Record the baseline test result, noting any pre-existing failure.

## 2. Implementation Slices

### 2.1 Migration and read models

**Traceability:** FR-034 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.1.1 Add failing tests for the migration, project list/get and task list/get on an empty index.
- [ ] 2.1.2 Add migration `0022_workforce_planning.sql` with `workforce_plans`, `workforce_projects`, `workforce_tasks` (status includes `pending`, `in_progress`, `done`, `blocked` for the later brief change) and their constraints; extend the migration-chain test.
- [ ] 2.1.3 Implement project and task read models.
- [ ] 2.1.4 Verify an empty index lists no projects and no tasks.

### 2.2 Assignment resolution and plan preview

**Traceability:** FR-034 · Knowledge: `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md`

- [ ] 2.2.1 Add failing tests for one employee per role, missing role, retired employee, ambiguous role, explicit assignment and wrong assignment.
- [ ] 2.2.2 Implement `domain/workforce_plan.py`: step ordering, role → active employees, `missing_roles[]`, `ambiguous_roles[]`, assignment validation.
- [ ] 2.2.3 Implement `workforce.project.plan` and CLI; assert no project or task row is created.
- [ ] 2.2.4 Verify a blocked plan returns the gaps and start refuses.

### 2.3 Approval gate and request key

**Traceability:** FR-034 · Knowledge: `knowledge/decisions/rule-approval-is-bound-to-one-version.md`, `knowledge/decisions/workforce-starts-are-idempotent.md`

- [ ] 2.3.1 Add failing tests for an unapproved workflow, a changed workflow, and the request key over workspace, scope, workflow, version and name.
- [ ] 2.3.2 Implement the approval check and the request key.
- [ ] 2.3.3 Verify a used plan and a changed workflow are handled as specified.

### 2.4 Start transaction, tasks and dependencies

**Traceability:** FR-034 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.4.1 Add failing tests for start, one task per step, assignee and role, and dependency wiring to task ids.
- [ ] 2.4.2 Implement `workforce.project.start` in one transaction; build task ids and map step keys to ids before inserting dependencies.
- [ ] 2.4.3 Verify a blocked or unknown plan creates nothing and a failure rolls back.

### 2.5 Idempotency

**Traceability:** FR-034 · Knowledge: `knowledge/decisions/workforce-starts-are-idempotent.md`

- [ ] 2.5.1 Add failing tests for repeat start with a used plan, a new identical plan, and a genuinely different name.
- [ ] 2.5.2 Implement the unique request key lookup and used-plan return.
- [ ] 2.5.3 Verify no duplicate project or task is created and a different name creates a distinct project.

## 3. Integration and Cross-Cutting Work

- [ ] 3.1 Register capability `workforce_planning: 1` and every `workforce.project.*` and `workforce.task.*` action.
- [ ] 3.2 Add the `vyasa workforce project ...` and `vyasa workforce task ...` subcommands.
- [ ] 3.3 Verify definitions and employee suites still pass unchanged.
- [ ] 3.4 Verify no operation writes outside the data folder and the index, and no query writes anything.

## 4. Final Verification

- [ ] 4.1 Run `venv/bin/python -m pytest tests/test_workforce_planning.py tests/test_workforce_employees.py tests/test_workforce_definitions.py`.
- [ ] 4.2 Run the full backend suite and record failures, skips and unverified checks honestly.
- [ ] 4.3 Verify each FR-034 scenario and map it to evidence.
- [ ] 4.4 Run `openspec validate be-workforce-planning --strict`.
- [ ] 4.5 Review the diff for scope creep and the trust boundary (no auto-assignment, no repository writes, no agent start).
- [ ] 4.6 Record the verification commands and outcomes.

## 5. Documentation and Handover

- [ ] 5.1 Update `docs/cli-queries.md` with the plan/start commands, blocking behavior and idempotency.
- [ ] 5.2 Capture a durable lesson in `knowledge/` if implementation reveals one; run `python3 scripts/verify_knowledge.py`.
- [ ] 5.3 Prepare the change summary with requirement, test and verification links.

## 6. Review, Merge, and Archive

- [ ] 6.1 Review the diff and confirm every in-scope requirement is addressed.
- [ ] 6.2 Confirm the review and verification gates are satisfied.
- [ ] 6.3 Prepare a pull request with the change ID and traceability.
- [ ] 6.4 Merge into `develop` only after review and verification.
- [ ] 6.5 Archive the change and preserve the traceability.

---

## Verification Record

| Check | Command or Evidence | Result | Notes |
|---|---|---|---|
| Unit tests | `venv/bin/python -m pytest tests/test_workforce_planning.py` | Not Run | |
| Integration / persistence tests | plan-start transaction, dependencies, idempotency | Not Run | |
| Contract tests | each `workforce.project.*` and `workforce.task.*` action | Not Run | |
| Regression | definitions and employees suites | Not Run | |
| Full backend suite | `venv/bin/python -m pytest` | Not Run | |
| Specification coverage | FR-034 mapped to tests | Not Verified | |
| OpenSpec validation | `openspec validate be-workforce-planning --strict` | Not Run | |

## Completion Summary

- **Implementation status:** Not Started
- **Requirements verified:** None yet
- **Outstanding failures or risks:** None recorded
- **Known deviations:** None
- **Pull request:** Not opened
- **Archive status:** Not Archived
