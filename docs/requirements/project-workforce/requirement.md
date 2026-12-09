# Requirement: Local Project Workforce

- **Package:** `docs/requirements/project-workforce/`
- **Status:** Draft — grill complete; all open decisions confirmed by the owner on 2026-12-09
- **Roadmap phase:** P4
- **Owns:** FR-029, FR-030, FR-031, FR-032, FR-033, FR-034, FR-035
- **Grill log:** [grill-log.md](grill-log.md)
- **Diagrams:** [diagrams.md](diagrams.md)
- **Features:** [fr-029-scope-definition.feature](features/fr-029-scope-definition.feature), [fr-030-team-and-stage-definitions.feature](features/fr-030-team-and-stage-definitions.feature), [fr-031-template-catalogue.feature](features/fr-031-template-catalogue.feature), [fr-032-workflow-definition.feature](features/fr-032-workflow-definition.feature), [fr-033-ai-employee-records.feature](features/fr-033-ai-employee-records.feature), [fr-034-project-planning.feature](features/fr-034-project-planning.feature), [fr-035-task-briefs-and-work-records.feature](features/fr-035-task-briefs-and-work-records.feature)

## Knowledge References

Checked with the `knowledge-first` skill before writing. The Phase 4 concepts and the decision were created in `knowledge/` first.

- `knowledge/product/scope-and-roadmap/phase-4.md` — the phase objective, in-scope and out-of-scope boundaries, completion criteria
- `knowledge/concepts/local-workforce.md` — scope, team, stage, role template, task template, workflow, AI employee, project, task, run, and the local-only boundary
- `knowledge/decisions/local-workforce-phase.md` — why the layer is native, local, and phase 4, and why it generalises the rules engine
- `knowledge/concepts/workspace-rules.md` — the existing crew, task, skill, approval, plan, run and untrusted-result model that this package generalises
- `knowledge/concepts/local-first.md` — no required login, network service, or cloud database
- `knowledge/concepts/field-ownership.md` — the workforce owns its definitions and local state and never project facts
- `knowledge/concepts/untrusted-content.md` — employee output and repository text are data, bounded and never instructions
- `knowledge/concepts/explicit-operations.md` — planning, starting, and running are separate actions the person confirms
- `knowledge/technologies/okf.md` — the definition file format

## Intent

Vyasa can say what projects exist and what is known about them, but it cannot say how a kind of project is delivered, who does each part, or what the worker needs to know. A person with several projects (Electron and Python development, Azure deployment, Godot games, documentation, OpenSpec specifications, OKF knowledge) repeats the same setup in each project and has no local place to record the teams, workflows and AI employees that carry the work.

The owner wants that layer inside Vyasa, kept entirely local: define a scope, its teams and workflows, create AI employees, start a workflow, and give each employee a brief it can act on. Chakra and Samanvaya are the reference for the model, but the feature must not require a Chakra login, package, database or shared company service.

## Scope

- **Included:**
  - A scope with an objective, technologies, teams, and optional links to indexed projects.
  - Teams (divisions) per area of work and ordered stages with outputs.
  - Reusable role templates, task templates, and skills with validation.
  - Workflows as ordered task templates with dependencies and a kind, approved as one version.
  - Local AI employee records with role, team, goal, backstory, skills, knowledge paths, reporting line, and status.
  - Planning a project from a workflow: preview, confirmation, one task per step, assignee per role, dependencies wired.
  - A bounded task brief assembled from the employee, template, skills, OKF knowledge, OpenSpec context, and earlier outputs.
  - Local records for projects, tasks, runs, outcomes, evidence, time, and tokens.
  - A portfolio link between a scope and indexed projects, without taking ownership of project facts.
- **Excluded:**
  - A Chakra login, Chakra package, Chakra database, or company master data.
  - A required Google Sheets, cloud, or multi-device workforce service.
  - Payroll, attendance, leave, or other employment records.
  - Autonomous agent execution without a confirmed plan and visible harness permission prompts.
  - Code writes, documentation writes, and deployments in the first release.
  - Remote execution of tasks on another machine.
- **Deferred:**
  - Write-capable employee tasks and their approval and sandbox model.
  - Deployment execution against Azure or another provider.
  - Import or export of a Chakra/Samanvaya workflow bundle.
  - Multi-device synchronization of workforce definitions.

## Requirements

### FR-029 — Scope Definition (P4)

Vyasa MUST let a person define a scope with an objective, the technologies it involves, the teams it needs, and optional links to indexed projects. A scope MUST be stored in Vyasa's own data folder, and defining or editing it MUST NOT change any repository, project fact, or shared registry record.

### FR-030 — Team and Stage Definitions (P4)

Vyasa MUST let a person define teams within a scope and ordered stages with the output each stage produces. It MUST reject a team or stage that belongs to another scope, and it MUST reject a stage order with duplicate positions or a missing name.

### FR-031 — Reusable Template Catalogue (P4)

Vyasa MUST provide reusable role templates, task templates, and skills with validation. A role template MUST declare a name, level, goal, responsibility, default skills, and the level it reports to. A task template MUST declare a role, objective, input, output schema, acceptance criteria, stage, kind, and skills. Skills MUST remain shared text with optional attached files; Vyasa MUST NOT execute a skill.

### FR-032 — Workflow Definition (P4)

Vyasa MUST let a person define a workflow as ordered task templates with dependencies and a kind. It MUST reject a dependency on a later or missing step, a repeated step key, a task template from another scope, and a workflow without at least one step. A workflow MUST run only after approval of its exact version; any edit MUST withdraw the approval.

### FR-033 — AI Employee Records (P4)

Vyasa MUST let a person create a local AI employee from a role in a team, with a name, goal, backstory, skills, knowledge paths, reporting line, and status. It MUST reject a reporting line that creates a cycle or names an inactive employee. It MUST allow retiring an employee without deleting the projects, tasks, runs, or evidence already recorded for them. An employee MUST have no password, e-mail, remote identity, or sign-in.

### FR-034 — Project Planning (P4)

Vyasa MUST let a person start a project from an approved workflow in a scope. Before creating anything it MUST show a plan with the tasks, the employee for each role, the dependencies, and the steps that cannot be assigned. It MUST create tasks only after confirmation, one per step, assign the employee for the role, and wire the dependencies. Repeating the same start request MUST NOT create duplicate tasks.

### FR-035 — Task Briefs and Work Records (P4)

Vyasa MUST assemble a bounded brief for a task from the employee, the task template, the skills, the OKF knowledge paths, the OpenSpec context, and the outputs of earlier steps, and MUST report what was cut to fit. It MUST record the project, tasks, assignee, status, runs, outcome, evidence, time, and tokens locally. Agent output MUST be stored as untrusted, agent-made data. The first release MUST NOT write into any repository.

## Expected Behaviour

- `fr-029-scope-definition.feature` — a scope is defined, validated, linked to indexed projects, and never changes a repository.
- `fr-030-team-and-stage-definitions.feature` — teams and stages are defined in one scope and cross-scope references are refused.
- `fr-031-template-catalogue.feature` — roles, tasks and skills are validated, reusable, and never executed.
- `fr-032-workflow-definition.feature` — workflows are ordered, dependencies are checked, and approval is bound to one version.
- `fr-033-ai-employee-records.feature` — employees are created, reporting cycles are refused, and retirement preserves history.
- `fr-034-project-planning.feature` — a plan is previewed, confirmed, created once, and assigned by role.
- `fr-035-task-briefs-and-work-records.feature` — a brief is bounded and complete, runs are recorded, and nothing is written in a repository.

## Constraints

- The layer MUST work with no network, no Chakra account, and no Chakra package installed (NFR-016, NFR-017, NFR-019, NFR-020; `knowledge/concepts/local-first.md`).
- Definitions MUST be OKF markdown in the data folder and state MUST be in the local SQLite index, with migrations that preserve existing rules data (NFR-003).
- A query MUST NOT plan, start, or run anything; each is a separate explicit action (NFR-021; `knowledge/concepts/explicit-operations.md`).
- Workforce fields MUST have an explicit owner and MUST NOT overwrite project facts or human-maintained registry fields (`knowledge/concepts/field-ownership.md`; DOR-001–012).
- Employee output and repository text MUST be bounded, sanitized, and treated as untrusted data (`knowledge/concepts/untrusted-content.md`; SEC controls in `docs/requirements/security-and-privacy/requirement.md`).
- Every result MUST distinguish detected, declared, generated, unknown, and stale, matching the existing evidence model (NFR-001, NFR-002, NFR-005).
- The existing workspace rules MUST continue to work; generalising the engine MUST NOT invalidate stored rules, approvals, runs or results.

## Acceptance Expectations

| Outcome | Check |
|---|---|
| A scope, teams, stages, roles, tasks, workflows and employees can be defined offline | End-to-end test with the network blocked and no Chakra package installed |
| Definitions are portable and reviewable | Fixture round-trip: write OKF, read it back, compare the validated model |
| Planning is previewed and idempotent | Test the plan response, confirm, repeat, and assert one task per step |
| Briefs are bounded and complete | Test with an oversized earlier output and assert the cut is reported |
| Reporting cycles and cross-scope references are refused | Negative validation tests |
| Retiring an employee preserves history | Retire, then read the project, tasks and runs |
| Rules still work after the engine is generalised | The existing workspace-rules test suite passes unchanged |
| No Chakra dependency | Import scan and a clean install test with no Chakra modules |

## Decisions

All grill decisions were confirmed by the owner on 2026-12-09.

| Decision | Confirmed direction | Grill |
|---|---|---|
| Where definitions live | One scope folder per workspace key under the data directory, like rules and skills, with an optional copy from another workspace | Q2 |
| Which Chakra surfaces are imitated | Samanvaya definitions, Yojana planning, Kaala work records; the management apps only as roster and lifecycle | Q3 |
| Starting a workflow | Reuse the rule approval model; an unapproved or edited workflow does not start | Q4 |
| A step with no employee | Block the plan and name the missing role and step; offer to create the employee from its role template | Q5 |
| Stable identifiers | Derive from the scope key plus a readable slug and a local sequence; never reuse a retired id | Q7 |
| OpenSpec context | Read an existing change and its specs; do not create or edit them in the first release | Q8 |
| Starter content | Ship editable starter packs for Electron/Python, Azure deployment (definition only), Godot, documentation, OpenSpec SDD, and OKF capture | Q9 |
| Offline proof | Automated test with no network and no Chakra package, plus an import scan | Q11 |
| Desktop interface | A separate UI change after the backend slices | Q12 |

## Delivery

Proposed OpenSpec changes, in order:

1. `be-workforce-definitions` — scope, teams, stages, role templates, task templates, skills, workflow files, validation, and local persistence.
2. `be-workforce-employees` — employee records, reporting lines, lifecycle, and validation.
3. `be-workforce-planning` — plan preview, confirmation, project and task creation, dependencies, idempotency.
4. `be-workforce-briefs` — brief assembly, OKF/OpenSpec context, bounds, run records, evidence, time, and tokens.
5. `be-workforce-portfolio` — scope-to-project links, coverage, and progress read models.
6. `ui-workforce` — the desktop workspace, editors, plan preview, task board, and brief view.

Each change is a vertical slice; a later change may refine the shared model but must preserve stored rules data or include a migration.
