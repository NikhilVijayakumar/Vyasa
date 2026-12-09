# Design: be-workforce-definitions

## 1. Overview

### Purpose

Implement the local definition layer for a project workforce: scopes, teams with ordered stages, role and task templates, and approved workflows, so later changes can create employees, plan projects and assemble briefs.

### Scope

Backend only: domain validation, OKF file storage, identifier allocation, workflow approval, explicit scope copy, actions, CLI, migration, tests. No employees, planning, runs, briefs, UI, or repository writes.

### Design Principles

- Reuse the workspace-rules pattern: OKF files in the data folder, front matter of JSON values, atomic writes, approval by hash, machine-local state in SQLite.
- Reuse the existing skill library; do not add a second skill model.
- Keep definitions human-readable and portable; keep only identifiers and approvals in the index.
- One explicit action per change; queries are read-only.
- Prefer the standard library and existing dependencies.

## 2. Context and Constraints

### Current State

`CLI/src/vyasa/domain/rules.py` validates rules and answers. `CLI/src/vyasa/application/rules.py` and `rules_files.py` read and write rule files under `<data>/rules/<workspace-key>/`, hash them, store approvals, plans, runs and results. `CLI/src/vyasa/application/skills.py` and `domain/skills.py` provide the shared per-workspace skill library. `CLI/src/vyasa/application/operations.py` registers actions and capabilities; `CLI/src/vyasa/__main__.py` exposes them as `vyasa rule ...` and `vyasa skill ...`. Migrations are forward-only files under `CLI/src/vyasa/adapters/sqlite/migrations/` with a chain test.

### Constraints

- Technical: Python 3.12+, existing AdharaSutra application, SQLite, pytest. No new dependency.
- Security and privacy: definitions are untrusted text; nothing is executed; no path or repository content leaks in errors; all data is machine-local.
- Performance: listing parses only the requested workspace; a scope read parses its own files only.
- Compatibility and migration: additive migration; workspace rules and skills keep working unchanged.
- Operational: no network, no Chakra package or login.

### Existing Decisions and Conventions

`knowledge/decisions/local-workforce-phase.md`, `workforce-definitions-per-workspace.md`, `workforce-identifiers-stable.md`, `rule-approval-is-bound-to-one-version.md`; the workspace-rules file and approval conventions.

### Knowledge References

- `knowledge/concepts/local-workforce.md` — domain terms and the local-only boundary.
- `knowledge/concepts/workspace-rules.md` — file, skill, approval and untrusted-output conventions reused here.
- `knowledge/decisions/local-workforce-phase.md` — phase and engine choice.
- `knowledge/decisions/workforce-definitions-per-workspace.md` — per-workspace storage and explicit copy.
- `knowledge/decisions/workforce-identifiers-stable.md` — slug plus local sequence; no reuse.
- `knowledge/decisions/rule-approval-is-bound-to-one-version.md` — approval by hash.
- `knowledge/concepts/field-ownership.md` — definitions own their text; project facts stay with the index.
- `knowledge/technologies/okf.md` — the file format.

## 3. Requirements and Traceability

| Requirement | Design element | Verification |
|---|---|---|
| FR-029 scope definition | `domain/workforce.py` scope validation; `application/workforce_files.py` scope file; `workforce.scope.*` | Unit validation; file round-trip; contract test |
| FR-029 links are references | scope `project_ids`; `workforce.scope.get` checks the index and returns `missing_projects[]` | Integration test with a project removed from the index |
| FR-030 teams and stages | team validation; nested team file; scope_id check | Unit and integration tests for order, duplicate position, cross-scope |
| FR-031 role and task templates | role and task validation; skill existence through `skills`; stage and role existence | Unit and contract tests |
| FR-031 skills are text | reuse `application/skills.py`; store ids only | Test that save and read never execute a file |
| FR-032 workflow definition | workflow validation; dependency and key checks; same-scope task ids | Unit and contract tests |
| FR-032 approval by version | `application/workforce.py` version hash and `workforce_workflow_approvals` | Tests for approve, edit, referenced edit, stale hash |
| Q2 copy | `workforce.scope.copy` reads a source scope tree and writes it atomically to the destination | Integration test for copy and existing-id refusal |
| Q7 identifiers | `workforce_identifiers` allocation and retirement | Tests for stable rename and no reuse |
| Local and explicit | query paths perform no write | Contract test |

## 4. Architecture and Design

### Architectural Approach

Add a new capability beside workspace rules, not inside it. The workforce domain and files reuse the rules conventions, and the skill library is shared. The application service owns validation, file IO and the identifier and approval tables; operations expose actions; the CLI exposes subcommands.

### Components and Responsibilities

| Component | Responsibility | Dependencies |
|---|---|---|
| `domain/workforce.py` | Shapes, limits, slug rules, `validate_scope`, `validate_team`, `validate_role`, `validate_task`, `validate_workflow`, cross-reference checks, workflow version hashing helpers | standard library, `domain/skills.py` for skill id shape |
| `application/workforce_files.py` | Per-workspace paths, atomic read/write/delete of scope trees, front-matter parsing, file hashes | `rules_files.workspace_key`, `os`, `json`, `hashlib` |
| `application/workforce.py` | Use cases: save/get/list/delete, identifier allocation and retirement, approval, copy, version hash over referenced definitions | domain, files, skills, index connection |
| `application/operations.py` | `workforce.*` actions, capability `workforce_definitions` | application service |
| `__main__.py` | `vyasa workforce ...` subcommands | operations |
| Migration `0021_workforce_definitions.sql` | `workforce_identifiers` (kinds `scope`, `team`, `role`, `task`, `workflow`, `employee`), `workforce_workflow_approvals` | SQLite |

### Interfaces and Contracts

The full operation contract is in `api-contract.md`. Inputs are JSON objects, validated field by field. Reads return typed dicts; errors are `INVALID_INPUT` or `INTERNAL_ERROR` with a safe message. The CLI accepts `--file -` for standard input, matching `rule save`.

### Key Workflows

1. **Define a scope**: validate slug/name/objective/technologies/project ids → allocate scope id from `workforce_identifiers` → write `scope.md` atomically → return id.
2. **Define a team, role or task**: load the scope → validate the record and its same-scope references → allocate id → write the file.
3. **Define a workflow**: load the scope's task templates → validate keys, dependencies and kind → allocate id → write the file → status `draft`.
4. **Approve a workflow**: recompute the version hash from the workflow and every referenced task, role and skill → compare with the caller's hash → store the approval.
5. **Copy a scope**: read the source tree → check every identifier is unused in the destination → write the destination tree atomically → insert and activate the copied identifiers.
6. **Read a scope**: parse its files → validate each → return valid records, plus `invalid[]` for malformed ones and `missing_projects[]` for links absent from the index.

## 5. Data and State Management

Files are the source of truth for definitions; SQLite holds identifiers and approvals. Writes are atomic at the file level, and a scope write or copy stages the whole tree before replacing it, so a failure leaves the previous tree intact. Identifiers are never deleted, only retired. Approval is derived, not a file field: status is `approved` only while the stored hash equals the current version hash.

## 6. Error Handling and Resilience

| Failure | Expected behaviour | Recovery |
|---|---|---|
| Invalid field or reference | `INVALID_INPUT` naming it; no write | Correct the input |
| Unknown root | `INVALID_INPUT` before any access | Configure the root |
| Malformed file | It appears in `invalid[]`; valid siblings still return | Fix or delete the file |
| Disk write failure | `INTERNAL_ERROR`; previous files intact | Retry |
| Existing copy id | `INVALID_INPUT`; destination unchanged | Choose another destination or remove the conflict |
| Stale approval hash | `INVALID_INPUT`; workflow stays draft | Re-read and approve |

## 7. Security and Privacy

Definitions are untrusted text parsed as data. No field is executed. Skills are text and are never run. Errors name fields and ids, never absolute paths or repository content. Project links are read-only ids checked against the index. Everything stays under the data folder and the local SQLite file; nothing is synchronized or sent to Chakra.

## 8. Quality Attributes

| Attribute | Requirement | Design response | Verification |
|---|---|---|---|
| Integrity | A failed write must not corrupt a scope | Stage and atomic replace; previous tree kept | Failure-injection test |
| Determinism | Same input yields the same files and hash | Fixed field order and fixed hash order | Round-trip hash test |
| Performance | Reading one scope is local to its folder | Parse only that folder | Timing-free functional test |
| Compatibility | Existing rules and skills keep working | Additive migration; no changed table | Existing suite plus migration-chain test |

## 9. Testing and Verification Strategy

### Behavioural Verification

Cover every scenario in `specs/workforce-definitions/spec.md`: valid and invalid scope, project link missing, team order and duplicate position, role and task validation, unknown skill, workflow order and dependency errors, approval by hash and withdrawal, copy and existing id, identifier stability and no reuse, and read-only queries.

### Test Strategy

- **Unit:** `domain/workforce.py` validators and version hash.
- **Integration:** `application/workforce_files.py` round-trip, atomic write and copy.
- **Persistence:** migration chain and identifier/approval tables.
- **Contract:** each `workforce.*` action through `operations.py` and the CLI.
- **Regression:** the existing workspace-rules and skills suites.

### Testability

Use an in-memory or temporary SQLite index and a temporary data directory, as the rules tests do. A fake index project set allows project-link tests.

### Verification Evidence

pytest output; migration-chain test; `openspec validate be-workforce-definitions --strict`; a manual CLI round-trip with `--file -`.

## 10. Implementation and Migration Considerations

### Implementation Order

1. Migration and identifier service.
2. Domain validators and file storage.
3. Scope actions and CLI.
4. Team, role and task actions.
5. Workflow validation, approval and version hash.
6. Copy.
7. Regression and contract tests.

### Migration and Rollout

Additive `0021`; no existing data changes. Rollout is this backend change first, then employees, planning, briefs, portfolio and UI. Rollback deletes the two tables and the workforce folder.

### Documentation and Operations

Update `docs/cli-queries.md` with the `vyasa workforce ...` commands and the file layout. No runbook or monitoring change.

## 11. Architecture Decision Checkpoint

- **New ADR required:** No.
- **Related ADRs:** `knowledge/decisions/local-workforce-phase.md`, `workforce-definitions-per-workspace.md`, `workforce-identifiers-stable.md`, `rule-approval-is-bound-to-one-version.md`.
- **Rationale:** The change applies existing decisions to a new capability and introduces no new architectural choice beyond the per-workspace and identifier decisions already recorded.

## 12. Risks, Trade-offs, and Open Questions

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Files and index disagree | A definition exists without an identifier row | Files are the source of truth; a missing row is repaired on save and reported on read |
| A malformed hand-edit hides valid work | A scope read fails entirely | Return `invalid[]` per file and keep valid siblings |
| Copy partially writes | Destination is left inconsistent | Stage the tree and replace atomically; refuse on any conflict |
| Approval covers stale references | A changed template is not noticed | Version hash includes referenced templates and skills |

### Trade-offs

Definitions are parsed on each read instead of cached; this keeps the index small and the files authoritative, at the cost of repeated parsing. Identifiers are never reclaimed, so the table grows slowly.

### Open Questions

None blocking.

## 13. Traceability

- **OpenSpec Change ID:** `be-workforce-definitions`
- **Proposal:** `proposal.md`
- **Specifications:** `specs/workforce-definitions/spec.md`
- **API and data contract:** `api-contract.md`
- **ADRs:** `adr.md`
- **Tasks:** `tasks.md`
- **Related architecture and documentation:** `knowledge/concepts/local-workforce.md`, `knowledge/concepts/workspace-rules.md`, `docs/cli-queries.md`

## 14. Design Readiness Review

- [x] The design addresses the proposal and the applicable specifications.
- [x] Component responsibilities and boundaries are clear.
- [x] Interfaces, contracts and workflows are defined.
- [x] Data, failure, security and quality concerns are addressed.
- [x] Testing and verification approaches are defined.
- [x] Existing decisions and conventions are respected.
- [x] The ADR checkpoint is complete.
- [x] Risks and open questions are explicit.
- [x] The design is detailed enough to derive tasks.

**Status:** Draft / Ready for task breakdown
