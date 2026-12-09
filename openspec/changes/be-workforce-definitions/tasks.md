# Implementation Tasks: be-workforce-definitions

- **OpenSpec Change ID:** `be-workforce-definitions`
- **Status:** Not Started
- **Related artifacts:** `proposal.md`, `specs/workforce-definitions/spec.md`, `design.md`, `api-contract.md`, `adr.md`

## Task Planning Rules

- One vertical slice at a time; each delivers observable behaviour with its tests and evidence.
- Follow Red-Green-Refactor: add the failing test, implement the minimum, then refactor.
- Reference the knowledge concept each slice depends on.
- Do not mark a task complete without the required verification evidence.
- Keep all work inside the approved scope: definitions only, no employees, planning, runs, briefs, UI, or repository writes.

---

## 1. Preparation and Baseline

- [ ] 1.1 Review the proposal, specification, contract, design and ADR checkpoint.
- [ ] 1.2 Inspect `domain/rules.py`, `application/rules.py`, `application/rules_files.py`, `application/skills.py`, `application/operations.py`, `__main__.py`, and the migration chain test.
- [ ] 1.3 Confirm the branch `feature/be-workforce-definitions-definitions` follows Git policy and includes the change ID.
- [ ] 1.4 Record the baseline: run the existing workspace-rules and skills tests and note any pre-existing failure (the AdharaSutra runtime may be absent).

## 2. Implementation Slices

### 2.1 Identifier allocation and migration

**Traceability:** FR-029, FR-033 (stable ids) · Knowledge: `knowledge/decisions/workforce-identifiers-stable.md`

- [ ] 2.1.1 Add failing tests for allocation, stability across rename, retirement, no reuse, and copy-conflict detection.
- [ ] 2.1.2 Add migration `0021_workforce_definitions.sql` with `workforce_identifiers` (including the `employee` kind reserved for `be-workforce-employees`) and `workforce_workflow_approvals`; extend the migration-chain test.
- [ ] 2.1.3 Implement identifier allocation and retirement in the application service.
- [ ] 2.1.4 Run the persistence and identifier tests.

### 2.2 Scope definition and persistence

**Traceability:** FR-029 · Knowledge: `knowledge/concepts/local-workforce.md`, `workforce-definitions-per-workspace.md`

- [ ] 2.2.1 Add failing tests for valid/invalid scope save, round-trip, unknown root, and missing project link.
- [ ] 2.2.2 Implement scope domain validation and `workforce_files` path/atomic read/write.
- [ ] 2.2.3 Implement `workforce.scope.save|get|list|delete` and `vyasa workforce scope ...`.
- [ ] 2.2.4 Verify the scope writes nothing outside `<data>/workforce/` and reports `missing_projects[]`.

### 2.3 Teams and ordered stages

**Traceability:** FR-030 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.3.1 Add failing tests for team save, stage order, duplicate position, empty team, and cross-scope reference.
- [ ] 2.3.2 Implement team validation and nested team files.
- [ ] 2.3.3 Implement `workforce.team.save|delete` and CLI; refuse deleting a referenced team.
- [ ] 2.3.4 Verify stage order and ownership errors.

### 2.4 Role templates

**Traceability:** FR-031 · Knowledge: `knowledge/concepts/local-workforce.md`, `workspace-rules.md`

- [ ] 2.4.1 Add failing tests for a complete role, each missing required field, and an unknown skill.
- [ ] 2.4.2 Implement role validation and role files.
- [ ] 2.4.3 Implement `workforce.role.save|delete` and CLI; refuse deleting a referenced role.
- [ ] 2.4.4 Verify skill references resolve through the shared skill library.

### 2.5 Task templates

**Traceability:** FR-031 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.5.1 Add failing tests for a complete task, unknown role, unknown stage, unknown skill, and unknown kind.
- [ ] 2.5.2 Implement task validation and task files, including `stage_ref` and skill ids.
- [ ] 2.5.3 Implement `workforce.task.save|delete` and CLI; refuse deleting a task used by a workflow.
- [ ] 2.5.4 Verify that saving or reading a skill never executes its attached files.

### 2.6 Workflow definition

**Traceability:** FR-032 · Knowledge: `knowledge/concepts/local-workforce.md`, `workspace-rules.md`

- [ ] 2.6.1 Add failing tests for ordered steps, repeated key, missing dependency, later-step dependency, cross-scope task, and empty workflow.
- [ ] 2.6.2 Implement workflow validation and workflow files.
- [ ] 2.6.3 Implement `workforce.workflow.save|get|list|delete` and CLI; status `draft` on write.
- [ ] 2.6.4 Verify dependency and key errors name the field and write nothing.

### 2.7 Workflow approval by version

**Traceability:** FR-032 · Knowledge: `knowledge/decisions/rule-approval-is-bound-to-one-version.md`

- [ ] 2.7.1 Add failing tests for approve, edit withdrawal, referenced-template withdrawal, referenced-skill withdrawal, and stale hash.
- [ ] 2.7.2 Implement the version hash over the workflow file and every referenced task, role and skill in a fixed order.
- [ ] 2.7.3 Implement `workforce.workflow.approve` and CLI; derive `approved` only while the hash matches.
- [ ] 2.7.4 Verify an edit to any referenced definition returns the workflow to `draft`.

### 2.8 Explicit scope copy

**Traceability:** Q2 · Knowledge: `knowledge/decisions/workforce-definitions-per-workspace.md`

- [ ] 2.8.1 Add failing tests for a full copy, source unchanged, existing active id refused, and existing retired id refused.
- [ ] 2.8.2 Implement `workforce.scope.copy` with staged atomic writes and identifier insert.
- [ ] 2.8.3 Verify destination project links are re-checked on read and the source is untouched.

## 3. Integration and Cross-Cutting Work

- [ ] 3.1 Register capability `workforce_definitions: 1` and every `workforce.*` action in `operations.py`.
- [ ] 3.2 Add `--file -` standard-input support and the `vyasa workforce ...` subcommand tree.
- [ ] 3.3 Verify the existing workspace-rules and skills suites still pass unchanged.
- [ ] 3.4 Verify no operation writes outside the data folder and no query writes anything.
- [ ] 3.5 Run the migration-chain test from an older index through `0021`.

## 4. Final Verification

- [ ] 4.1 Run `venv/bin/python -m pytest tests/test_workforce_definitions.py tests/test_workspace_rules.py`.
- [ ] 4.2 Run the full backend suite from `CLI/` and record failures, skips and unverified checks honestly.
- [ ] 4.3 Verify each FR-029 to FR-032 scenario against the implementation and map it to evidence.
- [ ] 4.4 Run `openspec validate be-workforce-definitions --strict`.
- [ ] 4.5 Review the diff for scope creep and the trust boundary (no execution, no repository writes, no path leakage).
- [ ] 4.6 Record the verification commands, outcomes and any pre-existing failures.

## 5. Documentation and Handover

- [ ] 5.1 Update `docs/cli-queries.md` with the `vyasa workforce ...` commands, the file layout and the approval model.
- [ ] 5.2 Capture any durable lesson in `knowledge/` as a standalone concept and run `python3 scripts/verify_knowledge.py`.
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
| Unit tests | `venv/bin/python -m pytest tests/test_workforce_definitions.py` | Not Run | |
| Integration / persistence tests | migration chain and copy tests | Not Run | |
| Contract tests | each `workforce.*` action through `operations.py` | Not Run | |
| Regression | `tests/test_workspace_rules.py` | Not Run | |
| Full backend suite | `venv/bin/python -m pytest` | Not Run | |
| Specification coverage | FR-029 to FR-032 mapped to tests | Not Verified | |
| OpenSpec validation | `openspec validate be-workforce-definitions --strict` | Not Run | |

## Completion Summary

- **Implementation status:** Not Started
- **Requirements verified:** None yet
- **Outstanding failures or risks:** None recorded
- **Known deviations:** None
- **Pull request:** Not opened
- **Archive status:** Not Archived
