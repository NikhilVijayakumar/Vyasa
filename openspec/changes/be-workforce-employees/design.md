# Design: be-workforce-employees

## 1. Overview

### Purpose

Add local AI employee records on top of the workforce definitions: create from a role in a team, validate reporting and references, and retire without losing history.

### Scope

Backend only: employee validation, file storage, reporting-line checks, knowledge-path validation, lifecycle, actions and CLI. No planning, tasks, runs, briefs, UI, authentication, or repository writes.

### Design Principles

- Reuse the definition file and identifier conventions.
- Keep the employee file the source of truth; no new table.
- Treat employee text and paths as untrusted data.
- Keep every action explicit; reads are read-only.
- A retired record is inactive but never deleted.

## 2. Context and Constraints

### Current State

`be-workforce-definitions` supplies `workforce_files` (workspace paths, atomic writes, front-matter parsing), the domain validators, the identifier service, and `application/skills.py`. There is no employee model.

### Constraints

- Technical: Python 3.12+, SQLite, pytest; no new dependency.
- Security: no credentials; knowledge paths must not escape allowed roots; nothing is executed.
- Compatibility: additive on `0021`; no change to definitions, rules or skills.
- Operational: local only, no network or Chakra.

### Existing Decisions and Conventions

`knowledge/decisions/local-workforce-phase.md`, `workforce-definitions-per-workspace.md`, `workforce-identifiers-stable.md`; the rules file and skills conventions.

### Knowledge References

- `knowledge/concepts/local-workforce.md` — the AI employee and lifecycle.
- `knowledge/concepts/workspace-rules.md` — persona and skill reuse.
- `knowledge/decisions/local-workforce-phase.md` — phase and boundary.
- `knowledge/decisions/workforce-definitions-per-workspace.md` — per-workspace ownership.
- `knowledge/decisions/workforce-identifiers-stable.md` — stable ids.
- `knowledge/concepts/field-ownership.md` — no project-fact writes.

## 3. Requirements and Traceability

| Requirement | Design element | Verification |
|---|---|---|
| FR-033 employee record | `domain/workforce_employee.py` validation; `application/workforce_employees.py` file read/write | Unit and round-trip tests |
| FR-033 no sign-in | allow-list of fields; unknown field refused | Negative tests for password, e-mail, token, sign-in |
| FR-033 reporting line | manager lookup in the scope; depth-first cycle check; retired manager refused | Unit and integration tests |
| FR-033 skills and knowledge | skill existence through `skills`; relative-path and root check; `missing_knowledge[]` on read | Unit, integration and path-escape tests |
| FR-033 retirement | status and `retired_at`; identifier state retired; no delete | Integration test and id-reuse test |
| Q7 identifiers | reuse `workforce_identifiers` with `kind='employee'` | Identifier tests |
| Local and explicit | query paths perform no write and read no knowledge content | Contract test |

## 4. Architecture and Design

### Architectural Approach

Add an employee module beside the definitions service. It reuses the definitions file helpers and identifier service, and does not touch the definitions validators beyond reading the scope tree.

### Components and Responsibilities

| Component | Responsibility | Dependencies |
|---|---|---|
| `domain/workforce_employee.py` | Field allow-list and limits, `validate_employee`, credential-field refusal, manager cycle check, relative knowledge-path check | standard library, `domain/skills.py` |
| `application/workforce_employees.py` | Save/get/list/retire; load scope, team, role and skills; read and write employee files; report missing knowledge | `workforce_files`, `workforce` (identifiers), `skills` |
| `application/operations.py` | `workforce.employee.*` actions and capability `workforce_employees` | application service |
| `__main__.py` | `vyasa workforce employee ...` subcommands | operations |

### Interfaces and Contracts

The contract is in `api-contract.md`. Employee input is a JSON object with an allow-list of fields. A saved employee returns `{id, scope_id, status}`. Reads return the full record plus `missing_knowledge[]`.

### Key Workflows

1. **Create**: load scope and check team and role are in it → validate fields and skills → validate knowledge paths → validate `reports_to` (active, same scope, no cycle) → allocate id → write file.
2. **Update**: load the existing employee → keep id, scope, team, role and slug → revalidate fields and reporting → write file.
3. **Retire**: load the employee → set `status=retired` and `retired_at` → write the file → set the identifier row to retired.
4. **Read**: parse the file → validate → check knowledge paths exist → return the record with `missing_knowledge[]`; a malformed file is listed in `invalid[]`.

## 5. Data and State Management

The employee file is the source of truth; the only index state is the identifier row. Reporting is checked by reading the scope's employee files, which is bounded by the scope size. Knowledge paths are stored as text and are not read by this change. Retirement is a one-way state transition in the first release.

## 6. Error Handling and Resilience

| Failure | Expected behaviour | Recovery |
|---|---|---|
| Invalid field, unknown reference, cycle, retired manager, credential field, escaping path | `INVALID_INPUT` naming it; no write | Correct the input |
| Malformed employee file | `invalid[]` entry; valid siblings still return | Fix or retire the file |
| Disk write failure | `INTERNAL_ERROR`; previous file intact | Retry |
| Retire an already retired employee | `INVALID_INPUT`; unchanged | No action |

## 7. Security and Privacy

The field allow-list refuses credentials and unknown fields. Knowledge paths are relative and confined to the workspace or data folder; absolute paths, `..` escapes, and symlinks that leave the root are refused. Employee text is sanitized and stored as data. Nothing is executed, no repository is written, and no record is synchronized.

## 8. Quality Attributes

| Attribute | Requirement | Design response | Verification |
|---|---|---|---|
| Integrity | Reporting graph is acyclic | Cycle check before every save | Unit tests for self, two-node and longer cycles |
| Safety | No credential or sign-in field | Allow-list, not a deny-list | Negative tests |
| Compatibility | Definitions, rules and skills unchanged | No changed table; new file folder only | Regression suite |
| Performance | Reads stay local to one scope | Read only the scope's employee folder | Functional test |

## 9. Testing and Verification Strategy

### Behavioural Verification

Every scenario in `specs/workforce-employees/spec.md`: create, unknown and cross-scope references, credential refusal, valid/cyclic/retired reporting, unknown skill, escaping and missing knowledge paths, retirement and history, retire twice, stable and non-reused ids, and read-only queries.

### Test Strategy

- **Unit:** `domain/workforce_employee.py`.
- **Integration:** file round-trip, reporting graph, knowledge path checks.
- **Persistence:** identifier state and no-reuse.
- **Contract:** each `workforce.employee.*` action through `operations.py` and the CLI.
- **Regression:** definitions, rules and skills suites.

### Testability

Temporary data and index directories as in the rules tests; a small fixture workspace with one scope, one team, one role and two employees.

### Verification Evidence

pytest output; migration-chain test unchanged; `openspec validate be-workforce-employees --strict`; manual CLI round-trip.

## 10. Implementation and Migration Considerations

### Implementation Order

1. Domain validation and cycle check.
2. File storage and identifier use.
3. Save/get/list.
4. Retirement.
5. Actions, CLI, contract and regression tests.

### Migration and Rollout

No migration; depends on `0021`. Rollout after `be-workforce-definitions`, before planning. Rollback deletes the `employees/` folder.

### Documentation and Operations

Add the employee commands and lifecycle to `docs/cli-queries.md`. No runbook change.

## 11. Architecture Decision Checkpoint

- **New ADR required:** No.
- **Related ADRs:** `local-workforce-phase.md`, `workforce-definitions-per-workspace.md`, `workforce-identifiers-stable.md`.
- **Rationale:** The change applies existing decisions; the no-sign-in rule is part of the local-workforce boundary already recorded.

## 12. Risks, Trade-offs, and Open Questions

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| A cycle slips through a hand-edit | Ambiguous assignment later | Every read validates the graph and reports the cycle |
| A knowledge path leaves the root | Unintended file exposure | Relative-only check and symlink resolution before acceptance |
| Retirement is reversed by a hand-edit | A retired employee becomes assignable | Reads treat any status other than `active` as inactive; validation refuses inconsistent records |

### Trade-offs

The reporting graph is recomputed on save and read instead of being indexed; scopes are small, so this keeps the model simple. Retirement is one-way in the first release; reactivation can be added with an explicit action later.

### Open Questions

None blocking.

## 13. Traceability

- **OpenSpec Change ID:** `be-workforce-employees`
- **Proposal:** `proposal.md`
- **Specifications:** `specs/workforce-employees/spec.md`
- **API and data contract:** `api-contract.md`
- **ADRs:** `adr.md`
- **Tasks:** `tasks.md`
- **Related architecture and documentation:** `knowledge/concepts/local-workforce.md`, `docs/cli-queries.md`, `openspec/changes/be-workforce-definitions/`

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
