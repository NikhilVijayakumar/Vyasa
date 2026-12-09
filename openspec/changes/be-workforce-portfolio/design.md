# Design: be-workforce-portfolio

## 1. Overview

### Purpose

Give a person one read-only view of a scope's portfolio: linked projects that still resolve, active and retired employees, uncovered roles, workflow approval readiness, planned project and task progress, and finished tasks without evidence, without storing a snapshot or owning project facts.

### Scope

Backend only: two read operations, derived list and detail models, limit handling, actions and CLI. No table, migration, write, scan or refresh.

### Design Principles

- Derive at read time; never store a portfolio snapshot.
- Report gaps instead of hiding them.
- Report freshness exactly as the index states it.
- The index owns project facts; the portfolio owns nothing.
- No repository read, no scan, no agent, no network.

## 2. Context and Constraints

### Current State

`be-workforce-definitions` supplies scope files with `project_ids[]`, teams, roles, task templates and workflows with current version hashes and approvals. `be-workforce-employees` supplies employee files with `role_id` and `status`. `be-workforce-planning` supplies `workforce_projects` and `workforce_tasks`. `be-workforce-briefs` supplies `workforce_runs` with state, evidence and outcome. The index supplies project rows, identity status and workspace freshness.

### Constraints

- Technical: Python 3.12+, SQLite, pytest; no new dependency and no migration.
- Security: read-only access; no absolute path, repository content, credential or network call in a response.
- Compatibility: existing definitions, employees, approvals, projects, tasks, runs, rules and skills are unchanged.
- Operational: a scope with many links or tasks must produce a bounded response.

### Existing Decisions and Conventions

- `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md`
- `knowledge/concepts/field-ownership.md`
- `knowledge/concepts/freshness-and-staleness.md`
- `knowledge/concepts/explicit-operations.md`
- `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md`

### Knowledge References

- `knowledge/concepts/local-workforce.md` — scope links, employees, workflows, projects, tasks, runs and the portfolio view.
- `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md` — computed at read time, no snapshot, no ownership.
- `knowledge/concepts/field-ownership.md` — the index owns project facts; the portfolio derives counts.
- `knowledge/concepts/freshness-and-staleness.md` — freshness is reported, never refreshed by a query.
- `knowledge/concepts/explicit-operations.md` — reading is separate from scanning and writing.
- `knowledge/concepts/local-first.md` — no network, login or cloud service.
- `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md` — an uncovered role is a visible gap.

## 3. Requirements and Traceability

| Requirement | Design element | Verification |
|---|---|---|
| Read-only projection | `application/workforce_portfolio.py` uses a read-only connection and existing loaders | Contract test; row counts and file snapshots before and after |
| Linked, resolved and missing projects | resolve `scope.project_ids` through `projects`; partition into `projects[]` and `missing_projects[]` | Unit and contract tests for all three cases |
| Employee and role coverage | employee files grouped by `role_id` and status; role partition | Unit and contract tests with retired-only role |
| Workflow approval readiness | reuse definitions current-hash computation and approval comparison | Unit test for edited workflow; contract test |
| Task progress | one grouped count query over `workforce_tasks` joined by root and scope | Persistence and contract tests |
| Missing evidence | existence query over submitted runs with non-empty evidence; reason split | Integration test for done, blocked and pending tasks |
| Freshness pass-through | index `freshness()` and project `state`/`identity_status` | Contract test on a partial index |
| Local and bounded | safe labels, list and missing-evidence caps, truncation flags | Security and boundary tests |
| Unknown scope | scope loader raises `INVALID_INPUT` | Negative contract test |

## 4. Architecture and Design

### Architectural Approach

Add a portfolio service beside the planning and brief services. It composes existing loaders rather than duplicating them: definitions load scopes, roles and workflows; employees load employee summaries; planning reads project and task counts; briefs expose run evidence existence; the index query layer supplies project rows and freshness. A pure aggregation module turns the loaded values into counts and partitions so the arithmetic and gap rules are unit-testable without files or SQLite.

### Components and Responsibilities

| Component | Responsibility | Dependencies |
|---|---|---|
| `domain/workforce_portfolio.py` | Group employees by role and status; partition roles into covered and uncovered; compute counts and limits; validate limit; build summary and detail models from already-loaded values | standard library, `domain/index.py` |
| `application/workforce_portfolio.py` | Load scope, roles, workflows, employees and approvals; read project rows, task counts and missing-evidence rows; read index freshness; assemble the list and detail | domain module, definitions, employees, planning, briefs, index |
| `application/operations.py` | `workforce.portfolio.list` and `workforce.portfolio.get`; capability `workforce_portfolio` | application service |
| `adapters/cli/workforce_command.py` | `vyasa workforce portfolio list|get` subcommands | operations |

No migration module. No new table.

### Interfaces and Contracts

The contract is in `api-contract.md`. `workforce.portfolio.list` returns a bounded scope summary list plus `total`, `truncated` and `index_freshness`. `workforce.portfolio.get` returns one scope with linked and missing projects, employee counts, role coverage, workflow readiness, project and task counts, missing evidence and `index_freshness`.

### Key Workflows

1. **List**: read the configured root → load scopes → for each scope up to the limit, compose the summary from definitions, employees, approvals, planning counts and run evidence → read index freshness once → return `total`, `truncated` and the list.
2. **Get**: read the configured root → load the scope by id or fail → load roles, workflows and employees in that scope → resolve linked project ids through the index → count projects and tasks → collect missing-evidence tasks up to the cap → read index freshness → return the detail.
3. **Read-only guarantee**: every function opens the index read-only, reads files as text, and returns; there is no insert, update, delete, `os.replace`, scan call or subprocess.

## 5. Data and State Management

No state is added. The portfolio joins existing owners:

- **Definitions:** scope fields and links, role ids and names, workflow ids and current version hashes.
- **Employees:** `role_id` and `status` per employee.
- **Approvals:** stored `version_hash` per workflow, compared with the current version hash.
- **Planning:** `workforce_projects` and `workforce_tasks`, filtered by root and scope.
- **Briefs:** `workforce_runs` states and evidence, used only to decide whether a finished task has evidence.
- **Index:** project `display_name`, `state`, `identity_status`, and the workspace freshness value.

The summaries are computed in memory. The service reads no output text and no knowledge or skill file other than what a workflow hash already requires.

## 6. Error Handling and Resilience

| Failure | Expected behaviour | Recovery |
|---|---|---|
| Unknown root | `INVALID_INPUT`; nothing read | Configure the root |
| Unknown scope | `INVALID_INPUT` naming the scope | Use an existing scope id |
| Limit outside 1–200 | `INVALID_INPUT` naming the limit | Use a valid limit |
| Missing linked project | Reported in `missing_projects[]`; the rest of the report continues | Rescan or relink the project |
| Uncovered role | Reported in `uncovered_roles[]`; the report continues | Create or reassign an active employee |
| Unapproved workflow | Counted and named as unapproved | Re-approve the current version |
| Corrupt definition file | The existing definitions loader reports it as invalid; the portfolio omits that record and continues | Repair the file |
| Index read failure | `INTERNAL_ERROR`; no state changed | Retry |
| Missing planning or run tables | Capability absent; no partial report | Apply the prerequisites |

A gap never fails the whole report. Only an unknown root or scope, an invalid limit, or an index read failure is an error.

## 7. Security and Privacy

- The index is opened read-only. The service performs no insert, update, delete or file write.
- Only workforce data files, the local index and the skill text needed for a workflow hash are read. No repository or checkout file is read, and no scan is started.
- Response fields are logical ids, names and counts. No absolute path, repository content, credential or agent output is included.
- Definition values are bounded by the definitions loader; the portfolio does not add free text beyond an existing name or objective.
- Everything is machine-local; no network, login or remote identity is involved.

## 8. Quality Attributes

| Attribute | Requirement | Design response | Verification |
|---|---|---|---|
| Read-only | No stored snapshot or write | Read-only connection; composition only | Snapshot and row-count test |
| Consistency | Counts match their parts | Pure aggregation with partition invariants | Unit tests on totals and partitions |
| Honesty | Gaps and freshness are visible | Missing projects, uncovered roles, unapproved workflows, missing evidence, index freshness | Gap and stale-index tests |
| Ownership | No project fact is owned | Index reads only | Project row equality test |
| Boundedness | A large scope stays bounded | List limit; missing-evidence cap and truncation flag | Boundary tests |
| Compatibility | No schema or data change | No migration; existing loaders reused | Regression suite |

## 9. Testing and Verification Strategy

### Behavioural Verification

Every scenario in `specs/workforce-portfolio/spec.md`: read-only change check, repeatability, no refresh, linked and missing projects, project-fact ownership, covered and uncovered roles, approved and edited workflows, task status counts, missing evidence reasons, pending exclusion, freshness pass-through, project state, path safety, bounds and unknown scope.

### Test Strategy

- **Unit:** `domain/workforce_portfolio.py` partitions, count sums, limit validation, truncation flags.
- **Integration:** scope, employee, workflow and approval loading; project resolution; task and run joins.
- **Persistence:** grouped task counts and evidence-existence query against migrations `0022` and `0023`.
- **Contract:** `workforce.portfolio.list` and `workforce.portfolio.get` success and error shapes.
- **Security:** no absolute path, no repository read, no scan or subprocess, read-only connection.
- **Regression:** definitions, employees, planning, briefs and workspace-rules suites.
- **Boundary:** data-folder and index snapshots unchanged after both operations.

### Testability

A temporary index and data folder with two scopes, linked present and absent projects, two roles with active and retired employees, one approved and one edited workflow, tasks in every status, and runs with empty and non-empty evidence. A partial index run covers freshness.

### Verification Evidence

pytest output, row-count and file-snapshot equality, count and gap assertions, freshness assertion, `openspec validate be-workforce-portfolio --strict`.

## 10. Implementation and Migration Considerations

### Implementation Order

1. Domain aggregation and limit validation.
2. Definition, employee and approval loading.
3. Project resolution and link partition.
4. Planning counts and missing-evidence query.
5. Portfolio list action and CLI.
6. Portfolio get action and CLI.
7. Bounds, security and regression tests.
8. Documentation.

### Migration and Rollout

No migration. The capability is available only when the prerequisite changes are present. Rollback removes the two actions and the capability; no stored data is deleted because none is added.

### Documentation and Operations

Add the portfolio commands and response fields to `docs/cli-queries.md`, including the read-only boundary, index freshness pass-through and the missing-evidence rule.

## 11. Architecture Decision Checkpoint

- **New ADR required:** Yes.
- **New decision:** `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md` — the portfolio is derived at read time, stores no snapshot, owns no project fact, and never rescans.
- **Existing decisions apply:** `ownership-based-conflict-resolution.md`, `observation-freshness-without-query-time-io.md`, `explicit-operations-are-separate-actions.md`.
- **Rationale:** Storing a snapshot or rescanning during a query would create a second owner for project facts and hidden work; the durable choice is recorded in the knowledge bundle.

## 12. Risks, Trade-offs, and Open Questions

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Recomputing on every read is slower | A large workspace takes longer | Indexed grouped queries; bounded lists |
| A stale index looks authoritative | Wrong progress impression | Freshness is always returned; no refresh |
| A missing link is noticed late | The report shows a gap | Missing projects are explicit |
| Evidence semantics drift | A finished task looks unverified | One rule: done or blocked with no evidence-bearing submitted run |
| A role appears covered by a retired employee | False readiness | Coverage counts active employees only |

### Trade-offs

The read is computed rather than cached, so it cannot go stale on its own but costs a join per request. The missing-evidence list is capped while its count stays complete, so a person sees both the size of the gap and a bounded sample. Project state is reported without inventing per-project freshness, which is less convenient but honest.

### Open Questions

None blocking.

## 13. Traceability

- **OpenSpec Change ID:** `be-workforce-portfolio`
- **Proposal:** `proposal.md`
- **Specifications:** `specs/workforce-portfolio/spec.md`
- **API and data contract:** `api-contract.md`
- **ADRs:** `adr.md`
- **Tasks:** `tasks.md`
- **Related architecture and documentation:** `knowledge/concepts/local-workforce.md`, `docs/cli-queries.md`, `openspec/changes/be-workforce-planning/`, `openspec/changes/be-workforce-briefs/`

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
