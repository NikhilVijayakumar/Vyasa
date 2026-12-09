# Interface and Data Contract: be-workforce-planning

- **OpenSpec Change ID:** `be-workforce-planning`
- **Proposing team:** be (backend)
- **Related proposal:** `proposal.md`
- **Related specifications:** `specs/workforce-planning/spec.md`
- **Related design:** `design.md`

## 1. Purpose

Fix the operations, payloads, errors and stored state for previewing and starting a project from an approved workflow, assigning tasks by role, wiring dependencies, and making a repeated start idempotent.

## 2. Scope

Included: plan preview, start, project and task read models, assignment resolution, dependency wiring, idempotency. Excluded: run, brief, agent output, evidence, time and token records, portfolio progress, UI, repository writes.

## 3. Interface Surface

Every action takes a configured workspace `root`. Capability `workforce_planning: 1`, on top of `workforce_definitions` and `workforce_employees`.

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.project.plan` | `vyasa workforce project plan --root R --file F` | `root`, `{scope_id, workflow_id, name, assignments?{step_key: employee_id}}` | `{plan_id, request_key, workflow{id, hash}, name, tasks[{step_key, task_template_id, role_id, assignee_id, depends_on[]}], missing_roles[], ambiguous_roles[], blocked, already_exists?}` | `INVALID_INPUT`, `WORKFLOW_NOT_APPROVED` |
| `workforce.project.start` | `vyasa workforce project start --plan P` | `plan_id` | `{project_id, request_key, status, tasks[]}`; returns the existing project when the plan was already used | `INVALID_INPUT`, `WORKFLOW_NOT_APPROVED` |
| `workforce.project.list` | `vyasa workforce project list --root R [--scope I]` | `root, scope_id?` | `projects[]`: `project_id, scope_id, workflow_id, name, status, task_count, created_at` | `INVALID_INPUT` |
| `workforce.project.get` | `vyasa workforce project get --root R --id P` | `root, project_id` | the project with `tasks[]` (id, step_key, template, role, assignee, status, depends_on[]) | `INVALID_INPUT` |
| `workforce.task.list` | `vyasa workforce task list --root R [--project P]` | `root, project_id?` | `tasks[]`: `task_id, project_id, step_key, task_template_id, role_id, assignee_id, status, depends_on[]` | `INVALID_INPUT` |
| `workforce.task.get` | `vyasa workforce task get --root R --id T` | `root, task_id` | one task with its dependencies and project | `INVALID_INPUT` |

`workforce.project.plan` reads a JSON object from `--file -` (256 KiB at most). It writes nothing. `workforce.project.start` takes only a plan id. Starting a used plan returns its existing project instead of failing. A plan whose workflow hash no longer matches the current approved hash is refused.

## 4. Error Model

| Condition | Error code | Response shape | Safe to show |
|---|---|---|---|
| Invalid field, unknown scope/workflow/plan/project/task, wrong or inactive employee, role mismatch, blocked plan, changed workflow, unknown assignment step, duplicate assignment | `INVALID_INPUT` | message naming the field, id, role or step; nothing created | Yes |
| Workflow not approved | `WORKFLOW_NOT_APPROVED` | message naming the workflow | Yes |
| Disk or database write failure | `INTERNAL_ERROR` | transaction rolled back | Yes, without a path |

Missing roles and ambiguous roles are not errors in `workforce.project.plan`; they are returned in `missing_roles[]` and `ambiguous_roles[]` with `blocked: true`. Starting a blocked plan is an `INVALID_INPUT` error.

## 5. Trust Boundary

- **Trusted configuration:** workspace root, plan input, and the owner-approved workflow and employees.
- **Untrusted data:** project name, step keys, and any referenced text are validated and sanitized before storage. None is executed.
- **Ownership:** the workforce owns projects and tasks; it reads definitions and employees and never writes a project fact or repository file.
- **Local only:** plans, projects and tasks are machine-local and never synchronized or sent to a network service.
- **Out-of-root:** an unconfigured root fails before any read or write.

## 6. Data Model

Migration `0022_workforce_planning.sql`:

| Table | Fields |
|---|---|
| `workforce_plans` | `plan_id TEXT PRIMARY KEY, root TEXT NOT NULL, scope_id TEXT NOT NULL, workflow_id TEXT NOT NULL, workflow_hash TEXT NOT NULL, request_key TEXT NOT NULL, payload TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL` |
| `workforce_projects` | `project_id TEXT PRIMARY KEY, root TEXT NOT NULL, scope_id TEXT NOT NULL, workflow_id TEXT NOT NULL, workflow_hash TEXT NOT NULL, request_key TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('started')), created_at TEXT NOT NULL, UNIQUE (root, request_key)` |
| `workforce_tasks` | `task_id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES workforce_projects(project_id), root TEXT NOT NULL, step_key TEXT NOT NULL, task_template_id TEXT NOT NULL, role_id TEXT NOT NULL, assignee_id TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','in_progress','done','blocked')), depends_on TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, UNIQUE (project_id, step_key)` |

The request key is the SHA-256 of the normalized `root`, `scope_id`, `workflow_id`, `workflow_hash` and project `name`. A plan id is a random 128-bit hex value. A project id is a random 128-bit hex value. A task id is `<project_id>.<step_key>`.

Invariants: one project per `(root, request_key)`; one task per `(project_id, step_key)`; every dependency names an earlier task in the same project; every assignee is an active employee with the step's role in the project's scope; a task is created only by starting a plan; a plan is used at most once but a repeat start returns the existing project.

## 7. Migrations and Backward Compatibility

Additive `0022`; no existing table or column changes. It depends on the definitions and employee kinds from `0021`. Existing indexes list no projects until migration. Rollback drops the three tables; no definition, rule, skill, or repository is affected.

## 8. Traceability

| Requirement | Operation | Field or rule | Acceptance scenario |
|---|---|---|---|
| FR-034 plan preview | `workforce.project.plan` | one entry per step; no write | A plan previews the work |
| FR-034 approval gate | `workforce.project.plan/start` | approved workflow hash | An unapproved workflow is refused; A changed workflow is refused |
| FR-034 missing roles | `workforce.project.plan/start` | `missing_roles[]`, `blocked` | A missing employee blocks the plan; A retired employee does not fill a role |
| FR-034 several employees | `workforce.project.plan` | `ambiguous_roles[]`, `assignments` | Ambiguous role is listed; An explicit assignment resolves it; A wrong assignment is refused |
| FR-034 confirmation | `workforce.project.start` | project plus one task per step in one transaction | Start creates the project and tasks; A blocked plan starts nothing; An unknown plan starts nothing |
| FR-034 dependencies | `workforce.project.start` | `depends_on[]` task ids | Dependencies are wired to task ids |
| FR-034 idempotency | `workforce.project.start` | unique `request_key`; used plan | Repeat the start; A new identical plan finds the project |
| Local/explicit | queries | no write | Query is read-only |

## 9. Contract Review

- [x] Every operation is listed with request, response, and errors.
- [x] The error model states which conditions produce which error.
- [x] The trust boundary covers out-of-root and untrusted input.
- [x] The data model states the invariants the index must hold.
- [x] Migration and backward compatibility are stated.
- [x] Every in-scope requirement is traced to an operation or rule.
- [x] No unresolved contract question remains.

**Status:** Draft / Ready for design
