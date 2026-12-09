# Design: be-workforce-planning

## 1. Overview

### Purpose

Turn an approved workflow into a previewed and confirmed project with one task per step, assigned by role and wired by dependency, without duplicates on retry.

### Scope

Backend only: plan preview, start transaction, project and task read models, assignment resolution, idempotency, migration `0022`, actions and CLI.

### Design Principles

- Preview and start are separate explicit actions.
- Block rather than guess on missing or ambiguous assignments.
- One transaction creates the project and all tasks.
- Files stay the source of truth for definitions; the index holds plans, projects and tasks.
- No repository writes and no agent start.

## 2. Context and Constraints

### Current State

`be-workforce-definitions` supplies scopes, teams, role and task templates, workflows and approval by version hash. `be-workforce-employees` supplies active employees with roles and reporting. The index has the `workforce_identifiers` and `workforce_workflow_approvals` tables.

### Constraints

- Technical: Python 3.12+, SQLite, pytest; no new dependency.
- Security: input names and step keys are sanitized; nothing executes; errors leak no path.
- Compatibility: additive migration; definitions and employees unchanged.
- Operational: local only; no network.

### Existing Decisions and Conventions

`knowledge/decisions/workforce-planning-blocks-on-missing-employees.md`, `workforce-starts-are-idempotent.md`, `rule-approval-is-bound-to-one-version.md`, `explicit-operations-are-separate-actions.md`.

### Knowledge References

- `knowledge/concepts/local-workforce.md` — project, task and plan.
- `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md` — block on gaps and ambiguity.
- `knowledge/decisions/workforce-starts-are-idempotent.md` — request key and repeat behavior.
- `knowledge/decisions/rule-approval-is-bound-to-one-version.md` — approved workflow hash.
- `knowledge/concepts/explicit-operations.md` — preview and start are separate.
- `knowledge/concepts/field-ownership.md` — tasks belong to the workforce.

## 3. Requirements and Traceability

| Requirement | Design element | Verification |
|---|---|---|
| FR-034 plan preview | `domain/workforce_plan.py` + `application/workforce_planning.py` plan; stores a plan row and returns it | Contract test; assert no project or task row |
| FR-034 approval gate | current workflow hash compared to the approval; rechecked at start | Tests for unapproved and changed workflow |
| FR-034 missing roles | role → active employees; `missing_roles[]`; `blocked` | Unit and contract tests, including retired employee |
| FR-034 several employees | `ambiguous_roles[]`; `assignments{step: employee}` validated | Tests for ambiguous, explicit and wrong assignment |
| FR-034 confirmation | `start` transaction: insert project and tasks, mark plan used | Integration test and count assertion |
| FR-034 dependencies | step order and `depends_on` mapped to created task ids | Test on a two-step dependency |
| FR-034 idempotency | unique `(root, request_key)`; used plan returns its project | Repeat-start and identical-plan tests |
| Local/explicit | query functions do not write | Contract test |

## 4. Architecture and Design

### Architectural Approach

Add a planning service that reads definitions and employees, resolves assignments, stores plans, and creates projects and tasks transactionally. Keep the resolution pure in the domain module so it is easy to test.

### Components and Responsibilities

| Component | Responsibility | Dependencies |
|---|---|---|
| `domain/workforce_plan.py` | Validate the plan request, order steps, resolve roles to candidates, validate explicit assignments, compute the request key, build the task payload | standard library, `domain/workforce.py` |
| `application/workforce_planning.py` | Load scope/workflow/employees, check approval, persist plans, start in one transaction, read projects and tasks | domain module, definitions, employees, index |
| `application/operations.py` | `workforce.project.*` and `workforce.task.*` actions; capability `workforce_planning` | application service |
| `__main__.py` | `vyasa workforce project ...` and `vyasa workforce task ...` | operations |
| Migration `0022_workforce_planning.sql` | `workforce_plans`, `workforce_projects`, `workforce_tasks` | SQLite |

### Interfaces and Contracts

The contract is in `api-contract.md`. `workforce.project.plan` writes only a plan row and returns a plan id. `workforce.project.start` reads the plan, rechecks the workflow hash, creates the project and tasks in one transaction, and marks the plan used.

### Key Workflows

1. **Plan**: load and approve the workflow → load scope task templates and employees → for each step, resolve the role to active employees → apply explicit assignments → mark missing or ambiguous → compute request key and check for an existing project → store the plan payload → return.
2. **Start**: load the plan → load the current workflow and recompare the hash → if blocked, refuse → in one transaction insert the project (or fetch the existing one by request key), insert tasks with task ids and dependencies, mark the plan used → return.
3. **Read**: return projects and tasks from the index; dependencies are returned as task ids.

## 5. Data and State Management

Plans are short-lived consent records; they store the resolved payload and are marked used at start. Projects and tasks are durable local state. The unique request key is the idempotency guard. Dependency edges are stored as a JSON array of task ids and are validated to name earlier tasks in the same project.

## 6. Error Handling and Resilience

| Failure | Expected behaviour | Recovery |
|---|---|---|
| Missing role or ambiguous role | Plan returns `blocked: true` with the gaps | Create or choose an employee, then re-plan |
| Start a blocked plan | `INVALID_INPUT`; nothing created | Resolve the gap |
| Workflow changed after plan | `INVALID_INPUT`; nothing created | Re-plan |
| Start an unknown or used plan | Used plan returns its project; unknown plan fails | Re-plan or read the project |
| Transaction failure | Roll back; no partial project | Retry |
| Repeated start or identical plan | Return the existing project and tasks | No action |

## 7. Security and Privacy

Project names and step keys are sanitized and length-capped. Assignments are validated against active employees in the same scope. No definition text is executed, no repository is written, and no path is returned. Everything is machine-local.

## 8. Quality Attributes

| Attribute | Requirement | Design response | Verification |
|---|---|---|---|
| Integrity | One project per request; one task per step | Unique constraints plus one transaction | Concurrency and repeat tests |
| Consistency | Dependencies point to earlier tasks | Build tasks in order and map keys to ids | Dependency test |
| Determinism | Same input gives the same request key and plan | Normalized key inputs; fixed step order | Key equality test |
| Compatibility | Definitions and employees unchanged | Additive migration | Regression suite |

## 9. Testing and Verification Strategy

### Behavioural Verification

Every scenario in `specs/workforce-planning/spec.md`: preview, unapproved and changed workflow, missing and retired role, ambiguous and explicit assignment, wrong assignment, start, blocked start, unknown plan, dependency wiring, repeat start, identical plan, and read-only queries.

### Test Strategy

- **Unit:** `domain/workforce_plan.py` resolution, ambiguity, assignments, request key.
- **Integration:** plan-start transaction, dependency wiring, idempotent repeat.
- **Persistence:** migration `0022`, unique constraints.
- **Contract:** each `workforce.project.*` and `workforce.task.*` action.
- **Regression:** definitions and employee suites.

### Testability

Temporary index and data folder; a fixture scope with a workflow and employees. A second plan for the same request key tests idempotency.

### Verification Evidence

pytest output, repeat-start assertion, dependency assertion, `openspec validate be-workforce-planning --strict`.

## 10. Implementation and Migration Considerations

### Implementation Order

1. Migration and read models.
2. Domain resolution and request key.
3. Plan action.
4. Start transaction and dependencies.
5. Idempotency and identical-plan detection.
6. CLI, contract and regression tests.

### Migration and Rollout

Additive `0022`, after definitions and employees, before briefs. Rollback drops the three tables; definitions and employees are unaffected.

### Documentation and Operations

Add the plan and start commands and the idempotency rule to `docs/cli-queries.md`.

## 11. Architecture Decision Checkpoint

- **New ADR required:** No.
- **Related ADRs:** `workforce-planning-blocks-on-missing-employees.md`, `workforce-starts-are-idempotent.md`, `rule-approval-is-bound-to-one-version.md`.
- **Rationale:** The two durable decisions are recorded in the knowledge bundle; the rest follows existing conventions.

## 12. Risks, Trade-offs, and Open Questions

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| A plan is abandoned | A plan row remains unused | Plans are small; an unused plan is harmless and can be pruned later |
| A duplicate request with a different name | Two projects for the same intent | The name is part of the key; the person sees the name in the preview |
| A changed workflow after start | Tasks refer to an older hash | The project stores the hash, so a later brief can report the mismatch |

### Trade-offs

The request key includes the workflow hash, so a changed workflow can create a new project of the same name. This is deliberate: the work differs. A later clone or rename action can cover genuine duplication.

### Open Questions

None blocking.

## 13. Traceability

- **OpenSpec Change ID:** `be-workforce-planning`
- **Proposal:** `proposal.md`
- **Specifications:** `specs/workforce-planning/spec.md`
- **API and data contract:** `api-contract.md`
- **ADRs:** `adr.md`
- **Tasks:** `tasks.md`
- **Related architecture and documentation:** `knowledge/concepts/local-workforce.md`, `docs/cli-queries.md`, `openspec/changes/be-workforce-definitions/`, `openspec/changes/be-workforce-employees/`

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
