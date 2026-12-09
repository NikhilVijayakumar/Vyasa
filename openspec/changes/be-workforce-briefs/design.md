# Design: be-workforce-briefs

## 1. Overview

### Purpose

Give a planned task a bounded, reproducible brief and a local work record for each explicit run, without launching an agent or writing a repository.

### Scope

Backend only: brief assembly and caps, safe knowledge and OpenSpec reads, run start/submit/cancel, work-record reads, untrusted output, migration `0023`, actions and CLI.

### Design Principles

- Brief, start, submit and cancel are separate explicit actions.
- Block rather than guess: missing sources are reported and unfinished dependencies refuse a start.
- The brief is derived and bounded; only its hash and cuts are persisted.
- Agent output is data, never instructions.
- Files stay the source of truth for definitions; the index holds runs and work records.
- No repository writes and no agent launch.

## 2. Context and Constraints

### Current State

`be-workforce-definitions` supplies scopes, teams, roles, task templates, workflows and approval by version hash. `be-workforce-employees` supplies active or retired employees with skills and knowledge paths. `be-workforce-planning` supplies projects and tasks with statuses `pending`, `in_progress`, `done` and `blocked`. The existing workspace-rules service already builds task text from skills and stores untrusted agent results.

### Constraints

- Technical: Python 3.12+, SQLite, pytest; no new dependency.
- Security: path escapes, unsafe ids, control characters and oversized input are refused or reported; no text executes.
- Compatibility: additive migration; planning tables, definitions, employees and workspace rules are unchanged.
- Operational: local only; no network and no subprocess.

### Existing Decisions and Conventions

- `knowledge/decisions/workforce-briefs-are-bounded.md`
- `knowledge/decisions/workforce-reads-openspec-context-only.md`
- `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md`
- `knowledge/decisions/explicit-operations-are-separate-actions.md`

### Knowledge References

- `knowledge/concepts/local-workforce.md` — task, brief, run and work record.
- `knowledge/decisions/workforce-briefs-are-bounded.md` — source order, caps and cut reporting.
- `knowledge/decisions/workforce-reads-openspec-context-only.md` — read a change, never edit it.
- `knowledge/concepts/workspace-rules.md` — existing skill text and untrusted-result pattern.
- `knowledge/concepts/untrusted-content.md` — repository and agent text are data.
- `knowledge/concepts/explicit-operations.md` — briefing, starting and submitting are separate.
- `knowledge/concepts/field-ownership.md` — the workforce owns its runs and never project facts.
- `knowledge/concepts/local-first.md` — no login, network or cloud service.
- `knowledge/concepts/agent-token-usage.md` — token data is approximate; absent means unknown.

## 3. Requirements and Traceability

| Requirement | Design element | Verification |
|---|---|---|
| FR-035 brief assembly | `domain/workforce_brief.py` builds the ordered source list; `application/workforce_briefs.py` loads sources | Unit and contract tests; source list and hash |
| FR-035 bounded brief | `domain/workforce_brief.py` applies total, per-source and aggregate caps and records cuts | Unit tests for each cap and cut reason |
| FR-035 explicit runs | `application/workforce_briefs.py` start transaction: dependency check, one-running index, run insert, task `in_progress` | Integration and persistence tests; no process started |
| FR-035 work records | `application/workforce_briefs.py` submit and cancel transactions; status mapping | Integration tests; unknown/null and zero assertions |
| FR-035 work-record read | `workforce.task.work` joins task, project, employee and runs | Contract test with zero, one and several runs |
| FR-035 untrusted output | output validation, 64 KiB bound, `source=agent`, `trusted=0`, labelled earlier output | Unit and contract tests; output size and labels |
| FR-035 OpenSpec context | read-only `openspec/changes/<id>` reader with safe id and file caps | Integration test; snapshot before and after |
| FR-035 no repository writes | all writes go to SQLite; knowledge/OpenSpec reads are text-only | Snapshot test of a checkout |
| Local/explicit | query functions do not write, read files or start a process | Contract test |

## 4. Architecture and Design

### Architectural Approach

Add a brief builder and run service beside the planning service. The builder is pure: it receives validated source values and returns text, hash, sources, cuts and missing entries. The application service is responsible for loading and sanitizing source values, resolving safe paths, reading files, and persisting runs transactionally. The CLI and actions remain adapters over the application service.

### Components and Responsibilities

| Component | Responsibility | Dependencies |
|---|---|---|
| `domain/workforce_brief.py` | Validate brief/submit inputs; order sources; apply caps; cut deterministically; compute hash; validate outcome, evidence, time and tokens | standard library, `domain/rules.py` sanitizer |
| `application/workforce_briefs.py` | Load task, project, employee and task template; load skills, knowledge, OpenSpec and earlier outputs; start/submit/cancel runs; read work records | domain module, definitions, employees, planning, skills, index |
| `application/operations.py` | `workforce.task.brief`, `workforce.task.work`, `workforce.run.*` actions; capability `workforce_briefs` | application service |
| `adapters/cli/workforce_command.py` | `vyasa workforce task ...` and `vyasa workforce run ...` subcommands | operations |
| Migration `0023_workforce_briefs.sql` | `workforce_runs`, indexes and checks | SQLite |

### Interfaces and Contracts

The contract is in `api-contract.md`. `workforce.task.brief` is read-only. `workforce.run.start` assembles the same deterministic brief, stores its hash and cuts, creates a running run, and sets the task `in_progress`. `workforce.run.submit` records the result and closes the run and task in one transaction. `workforce.run.cancel` closes the run and returns the task to `pending`.

### Key Workflows

1. **Brief**: load task and project → load task template and employee → collect task-template and employee skills → collect employee knowledge paths → optionally load the named OpenSpec change → load the latest submitted output of each dependency → order sources → cap and cut → hash → return. No write.
2. **Start**: load task → verify root, status, active assignee, readable task template, dependencies all `done`, and no running run → assemble brief → in one transaction insert the running run with `brief_hash` and `brief_cut`, set task `in_progress` → return the brief and run id.
3. **Submit**: load run → require `running` → validate result and bound output → in one transaction update the run with outcome, output, hash, evidence, elapsed time, tokens and `submitted_at`; set the task `done` for `completed` and `blocked` otherwise → return.
4. **Cancel**: load run → require `running` → in one transaction set the run `cancelled` and the task `pending` → return.
5. **Read**: return run summaries, one run with output, or a work record joining task, project, employee and runs. No file reads and no writes.

## 5. Data and State Management

`workforce_runs` is the only new table. It stores the run identity, harness, state, brief hash and cuts, optional OpenSpec change id, timestamps, optional outcome/evidence/time/tokens, and bounded output with a hash and untrusted flags. The full brief is not stored. The task status is the planning table's status and is updated in the same transaction as the run.

The partial unique index `(task_id) WHERE state = 'running'` enforces one open run per task even if two callers start at once. The submit and cancel transactions re-read the run state before writing, so a closed run cannot be closed twice.

## 6. Error Handling and Resilience

| Failure | Expected behaviour | Recovery |
|---|---|---|
| Missing knowledge file or skill | Brief reports it in `missing[]` and continues | Restore the file or remove the reference |
| Missing earlier output | Brief reports it and continues | Run the earlier task first |
| Unsafe knowledge path | Brief reports `unsafe_path` and skips it | Fix the employee or the file |
| Unknown OpenSpec change | Brief fails with `INVALID_INPUT` and names the change | Correct the change id |
| Missing OpenSpec file | Brief reports it in `missing[]` and continues | Restore the file |
| Unfinished dependency | Start fails with `INVALID_INPUT` and names it | Complete the dependency |
| Existing running run | Start fails with `INVALID_INPUT` and names it | Submit or cancel it |
| Inactive assignee or missing template | Start fails with `INVALID_INPUT` and names it | Restore an active employee or template |
| Closed run | Submit/cancel fails with `RUN_CLOSED` | Read the stored work record |
| Oversized output | Submit fails with `INVALID_INPUT`; run stays running | Summarize the output and retry |
| Transaction failure | Roll back; no partial run or task status | Retry |

## 7. Security and Privacy

- All file reads are bounded and text-only. Paths are resolved and checked against the workspace root and data folder; symlinks that escape are refused. Absolute paths and `..` escapes are refused.
- OpenSpec changes are addressed by a safe id under the workspace's `openspec/changes/`; no other path is read. The change is never written.
- Untrusted text is sanitized of control and bidirectional-format characters before it is included or stored. It is always labelled as data.
- Output is capped at 64 KiB; evidence is capped by count and field length. Unknown time and tokens are null, not zero.
- No subprocess, network call, credential, login, or remote identity is involved. All state is local and unsynchronized.

## 8. Quality Attributes

| Attribute | Requirement | Design response | Verification |
|---|---|---|---|
| Determinism | Same inputs give the same brief and hash | Fixed source order and deterministic cuts | Hash equality test |
| Integrity | One running run; no partial work record | Partial unique index and one transaction per transition | Concurrency and rollback tests |
| Honesty | Cuts and missing sources are visible | `cut[]` and `missing[]` on every brief | Oversized and missing-source tests |
| Safety | No repository writes and no execution | Text-only reads, index-only writes, no subprocess | Checkout snapshot test |
| Privacy | No path, credential or network leak | Safe labels and root checks | Negative path and error tests |
| Compatibility | Planning, definitions and rules unchanged | Additive table and migration | Regression suites |

## 9. Testing and Verification Strategy

### Behavioural Verification

Every scenario in `specs/workforce-briefs/spec.md`: source assembly, missing sources, determinism, per-source and total cuts, earlier-output limit, start without launch, dependency and running-run refusals, submit with complete and unknown values, failed outcome, cancellation, double close, work record, untrusted output, OpenSpec context, and repository-write checks.

### Test Strategy

- **Unit:** `domain/workforce_brief.py` source order, caps, UTF-8 cuts, hash, result validation, unknown/null handling.
- **Integration:** safe knowledge and OpenSpec reads, start/submit/cancel transactions, dependency gate, one-running-run index.
- **Persistence:** migration `0023`, checks and partial index.
- **Contract:** each `workforce.task.*` and `workforce.run.*` action.
- **Security:** path escape, symlink escape, unsafe change id, oversized output, instruction-like earlier output.
- **Regression:** definitions, employees, planning and workspace-rules suites.
- **Boundary:** checkout tree hash before and after a full brief/start/submit flow.

### Testability

A temporary index and data folder, a scope with an approved workflow, an employee, a planned task, a temp knowledge file and a fixture OpenSpec change. A run submitted with null time and tokens and another with zero covers the unknown/zero distinction.

### Verification Evidence

pytest output, checkout snapshot equality, cut and missing assertions, `openspec validate be-workforce-briefs --strict`.

## 10. Implementation and Migration Considerations

### Implementation Order

1. Migration and run persistence.
2. Domain brief builder and caps.
3. Knowledge and OpenSpec readers.
4. `workforce.task.brief` action and CLI.
5. Start transaction and dependency/running-run checks.
6. Submit, cancel and task status transitions.
7. Work-record reads.
8. Contract, security and regression tests.
9. Documentation.

### Migration and Rollout

Additive `0023`, after planning. Rollback drops `workforce_runs`; a task left `in_progress` is reset to `pending` by the rollback procedure. Definitions, employees, projects, tasks and rules remain.

### Documentation and Operations

Add the brief, start, submit, cancel, run-list, run-get and work commands to `docs/cli-queries.md`, including the caps, untrusted output and no-repository-write boundary.

## 11. Architecture Decision Checkpoint

- **New ADR required:** No.
- **Existing decisions apply:** `workforce-briefs-are-bounded.md`, `workforce-reads-openspec-context-only.md`, `agent-results-are-untrusted-and-handed-back-by-cli.md`, `explicit-operations-are-separate-actions.md`.
- **Rationale:** The durable choices are recorded in the knowledge bundle; the rest follows the existing rules/run and planning patterns.

## 12. Risks, Trade-offs, and Open Questions

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| A huge knowledge file starves later sources | The agent gets less context | Caps and cut report; split the knowledge file |
| A brief changes after start | The agent may work from older context | The run records the hash; `task.brief` can be compared |
| An abandoned run blocks retries | The task stays `in_progress` | Cancel returns it to `pending` |
| A missing employee file leaves history unreadable | The work record loses the name | The task still names the assignee id; `employee` is null |
| Agent output contains hostile text | Prompt injection risk | Labelled untrusted data, bounded, never executed |
| Tokens are approximate or absent | Misleading totals | Stored per run; null means unknown; no billing claim |

### Trade-offs

The brief is derived rather than stored, so a later context change produces a different brief; the run hash makes the difference visible. A knowledge path names one file, not a directory tree, keeping reads bounded and predictable. The first release refuses a start with an unfinished dependency rather than allowing out-of-order work.

### Open Questions

None blocking.

## 13. Traceability

- **OpenSpec Change ID:** `be-workforce-briefs`
- **Proposal:** `proposal.md`
- **Specifications:** `specs/workforce-briefs/spec.md`
- **API and data contract:** `api-contract.md`
- **ADRs:** `adr.md`
- **Tasks:** `tasks.md`
- **Related architecture and documentation:** `knowledge/concepts/local-workforce.md`, `docs/cli-queries.md`, `openspec/changes/be-workforce-planning/`

## 14. Design Readiness Review

- [x] The design addresses the proposal and specifications.
- [x] Component responsibilities and boundaries are clear.
- [x] Interfaces, contracts and workflows are defined.
- [x] Data, failure, security and quality concerns are addressed.
- [x] Testing and verification approaches are defined.
- [x] Existing decisions and conventions are respected.
- [x] The ADR checkpoint is complete.
- [x] Risks and open questions are explicit.
- [x] The design is detailed enough to derive tasks.

**Status:** Draft / Ready for task breakdown
