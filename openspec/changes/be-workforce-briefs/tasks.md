# Implementation Tasks: be-workforce-briefs

- **OpenSpec Change ID:** `be-workforce-briefs`
- **Status:** Not Started
- **Related artifacts:** `proposal.md`, `specs/workforce-briefs/spec.md`, `design.md`, `api-contract.md`, `adr.md`
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`

## Task Planning Rules

- One vertical slice at a time, with tests and evidence.
- Follow Red-Green-Refactor.
- Brief, start, submit and cancel stay separate actions; a query writes nothing.
- Never store the full brief; store its hash and cuts.
- Never write a repository, launch an agent, or run a skill script.
- Agent output is untrusted data; unknown time and tokens stay null.

---

## 1. Preparation and Baseline

- [ ] 1.1 Review the proposal, specification, contract, design and ADR checkpoint.
- [ ] 1.2 Confirm `be-workforce-definitions`, `be-workforce-employees` and `be-workforce-planning` are implemented.
- [ ] 1.3 Inspect the rules run/text helpers, skill reader, workforce services, SQLite index layer, CLI and actions.
- [ ] 1.4 Record the baseline test result, noting any pre-existing failure.

## 2. Implementation Slices

### 2.1 Run persistence and read models

**Traceability:** FR-035 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.1.1 Add failing tests for the migration, empty run list, unknown run, and the one-running-run constraint.
- [ ] 2.1.2 Add migration `0023_workforce_briefs.sql` with `workforce_runs`, the checks, the partial unique index and the lookup indexes; extend the migration-chain test.
- [ ] 2.1.3 Implement run persistence and the `run.list`, `run.get` and `task.work` read models.
- [ ] 2.1.4 Verify an empty index lists no runs and a task work record reports no runs with a null latest outcome.

### 2.2 Brief assembly and caps

**Traceability:** FR-035 · Knowledge: `knowledge/decisions/workforce-briefs-are-bounded.md`

- [ ] 2.2.1 Add failing unit tests for source order, missing sources, deterministic hash, per-source cut, total cut, OpenSpec aggregate cut, earlier-output limit, and UTF-8 boundary cuts.
- [ ] 2.2.2 Implement `domain/workforce_brief.py`: ordered sources, caps, cut and missing entries, hash, and the deterministic marker.
- [ ] 2.2.3 Verify the same inputs produce the same text and hash and every cut is reported.

### 2.3 Source loading: employee, template, skills, knowledge and earlier outputs

**Traceability:** FR-035 · Knowledge: `knowledge/concepts/untrusted-content.md`, `knowledge/decisions/workforce-briefs-are-bounded.md`

- [ ] 2.3.1 Add failing integration tests for an employee, task template, task and employee skills, a knowledge file, a missing file, a path escape, a symlink escape, and an earlier output.
- [ ] 2.3.2 Implement source loading with bounded text reads, safe path resolution, skill deduplication, and the latest submitted dependency output.
- [ ] 2.3.3 Implement `workforce.task.brief` and its CLI; assert it writes no run or file.
- [ ] 2.3.4 Verify missing and unsafe sources are reported, not invented.

### 2.4 OpenSpec context read-only

**Traceability:** FR-035 · Knowledge: `knowledge/decisions/workforce-reads-openspec-context-only.md`

- [ ] 2.4.1 Add failing tests for a named change with proposal, design, tasks and specs; a missing change; an unsafe id; a missing design file; and no file change.
- [ ] 2.4.2 Implement the safe `openspec/changes/<id>` reader with text-only, capped reads.
- [ ] 2.4.3 Verify the change files are byte-identical before and after briefing.

### 2.5 Start, dependency gate and one running run

**Traceability:** FR-035 · Knowledge: `knowledge/decisions/explicit-operations-are-separate-actions.md`

- [ ] 2.5.1 Add failing tests for a start, unfinished dependency, completed task, retired assignee, missing template, existing running run, and no agent launch.
- [ ] 2.5.2 Implement `workforce.run.start` in one transaction; store the brief hash and cuts, insert the running run, and set the task `in_progress`.
- [ ] 2.5.3 Verify a refusal creates no run and changes no task.

### 2.6 Submit, cancel and untrusted output

**Traceability:** FR-035 · Knowledge: `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md`

- [ ] 2.6.1 Add failing tests for a completed outcome, failed/unknown/blocked outcomes, null and zero elapsed/tokens, evidence bounds, oversized output, double submit, cancellation and retry.
- [ ] 2.6.2 Implement `domain` result validation and `workforce.run.submit`; store output with `source=agent` and `trusted=0`, evidence, outcome, time and tokens, and update the task status in one transaction.
- [ ] 2.6.3 Implement `workforce.run.cancel`; set the run `cancelled` and the task `pending`.
- [ ] 2.6.4 Verify the work record marks output and evidence untrusted and distinguishes null from zero.

## 3. Integration and Cross-Cutting Work

- [ ] 3.1 Register capability `workforce_briefs: 1` and every `workforce.task.brief`, `workforce.task.work`, and `workforce.run.*` action.
- [ ] 3.2 Add the `vyasa workforce task ...` and `vyasa workforce run ...` subcommands.
- [ ] 3.3 Verify definitions, employees, planning and workspace-rules suites still pass unchanged.
- [ ] 3.4 Verify no operation launches a process, contacts a network, or writes outside the data folder and index.
- [ ] 3.5 Add the checkout snapshot test: brief, start, submit and read leave every checkout file unchanged.

## 4. Final Verification

- [ ] 4.1 Run `venv/bin/python -m pytest tests/test_workforce_briefs.py tests/test_workforce_planning.py tests/test_workforce_employees.py tests/test_workforce_definitions.py`.
- [ ] 4.2 Run the full backend suite and record failures, skips and unverified checks honestly.
- [ ] 4.3 Verify each FR-035 scenario and map it to evidence.
- [ ] 4.4 Run `openspec validate be-workforce-briefs --strict`.
- [ ] 4.5 Review the diff for scope creep, path escapes, silent cuts, stored full briefs, agent launch and repository writes.
- [ ] 4.6 Record the verification commands and outcomes.

## 5. Documentation and Handover

- [ ] 5.1 Update `docs/cli-queries.md` with brief, start, submit, cancel, run-list, run-get and work commands, caps, untrusted output and the no-repository-write boundary.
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
| Unit tests | `venv/bin/python -m pytest tests/test_workforce_briefs.py` | Not Run | |
| Integration / persistence tests | source reads, start/submit/cancel, one running run | Not Run | |
| Contract tests | each `workforce.task.*` and `workforce.run.*` action | Not Run | |
| Security tests | path escape, symlink escape, unsafe change id, oversized output | Not Run | |
| Checkout snapshot | tree unchanged after brief/start/submit | Not Run | |
| Regression | definitions, employees, planning and rules suites | Not Run | |
| Full backend suite | `venv/bin/python -m pytest` | Not Run | |
| Specification coverage | FR-035 mapped to tests | Not Verified | |
| OpenSpec validation | `openspec validate be-workforce-briefs --strict` | Not Run | |

## Completion Summary

- **Implementation status:** Not Started
- **Requirements verified:** None yet
- **Outstanding failures or risks:** None recorded
- **Known deviations:** None
- **Pull request:** Not opened
- **Archive status:** Not Archived
