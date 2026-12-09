# Change Proposal: be-workforce-planning

- **Change ID:** `be-workforce-planning` — branch `feature/be-workforce-planning-planning` (roadmap phase P4)
- **Requirement package:** `docs/requirements/project-workforce/requirement.md`, FR-034
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`
- **Related changes:** `be-workforce-briefs`, `be-workforce-portfolio`, `ui-workforce`

## Why

An approved workflow still describes work in the abstract. A person needs to start a project from it and receive concrete tasks, each owned by an AI employee, with dependencies wired, without duplicate tasks on a repeated start. This change adds a previewed, confirmed, idempotent plan that creates the project and its tasks locally and creates nothing until the person confirms.

## What Changes

- **workforce-planning** (new capability): preview a project plan from an approved workflow, then confirm it to create one project and one task per step.
- **Plan preview** (FR-034): names the workflow version, the task for each step, the employee for each role, the dependencies, and the steps that cannot be assigned; writes nothing.
- **Assignment by role** (FR-034): an active employee in the scope fills the step's role; a missing role blocks the plan; several employees for one role need an explicit choice.
- **Confirmation** (FR-034): one task per step, the chosen assignee, dependencies wired to the earlier tasks, and a stored project.
- **Idempotency** (FR-034): repeating the same start returns the existing project and tasks and creates no duplicate.
- **Approval gate** (FR-032/FR-034): an unapproved or changed workflow cannot produce a plan.

Excluded: running a task, assembling a brief, agent output, evidence, time and token records, portfolio progress, the UI, and any repository write.

## Knowledge References

- `knowledge/concepts/local-workforce.md` — project, task, plan and assignment
- `knowledge/decisions/local-workforce-phase.md` — phase and explicit execution boundary
- `knowledge/concepts/workspace-rules.md` — the plan-then-start consent pattern
- `knowledge/decisions/rule-approval-is-bound-to-one-version.md` — approved workflow version
- `knowledge/concepts/explicit-operations.md` — preview and start are separate explicit actions
- `knowledge/concepts/field-ownership.md` — the workforce owns tasks and never project facts
- `knowledge/decisions/workforce-identifiers-stable.md` — stable employee and definition ids

## Risks

- A preview could create state: the plan operation only reads and returns a plan id; nothing is written until start.
- An employee could be assigned to the wrong role: assignment is checked against the role in the same scope and shown in the preview.
- A repeated start could duplicate tasks: the project carries a request key with a unique constraint, and a used plan returns its existing project.
- A workflow could change between preview and start: start rechecks the workflow hash named by the plan and refuses a mismatch.
- A missing employee could be auto-created: the plan blocks and lists the gap; creating an employee stays a separate explicit action.

## Open Questions

None blocking.
