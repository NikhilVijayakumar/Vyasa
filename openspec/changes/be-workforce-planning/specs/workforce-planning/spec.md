## Purpose

Let a person preview and confirm a project from an approved workflow, creating one locally stored task per step, assigned by role, with dependencies wired, and no duplicates on a repeated start.

## ADDED Requirements

### Requirement: Plan preview

The system SHALL produce a plan for a project from an approved workflow without creating a project, task, run, or file. The plan SHALL name the workflow id and version hash, one entry per step with its task template and role, the employee that would fill the role, the earlier steps it depends on, and any step that cannot be assigned. Producing a plan SHALL be a separate action from starting it.

#### Scenario: A plan previews the work

- **GIVEN** an approved workflow with three steps and one active employee per role
- **WHEN** `workforce.project.plan` is called with a scope, workflow and project name
- **THEN** the plan lists three tasks, each with its role, employee and dependencies
- **AND** no project or task is created

#### Scenario: An unapproved workflow is refused

- **GIVEN** a workflow that is not approved
- **WHEN** a plan is requested
- **THEN** it fails with `WORKFLOW_NOT_APPROVED` naming the workflow
- **AND** no plan is produced

#### Scenario: A changed workflow is refused

- **GIVEN** a plan made under workflow hash H
- **WHEN** the workflow changes and the plan is started
- **THEN** the start fails with `INVALID_INPUT` naming the changed workflow
- **AND** no project or task is created

### Requirement: Missing roles block the plan

The system SHALL mark a plan blocked when a step's role has no active employee in the scope, SHALL list each missing role and step, and SHALL create nothing. It SHALL never create an employee or reassign the step silently.

#### Scenario: A missing employee blocks the plan

- **GIVEN** a workflow step whose role has no active employee
- **WHEN** a plan is requested
- **THEN** the plan is blocked and lists the missing role and step
- **AND** starting the plan fails with `INVALID_INPUT` and creates nothing

#### Scenario: A retired employee does not fill a role

- **GIVEN** the only employee for a role is retired
- **THEN** the plan treats the role as missing

### Requirement: Several employees need a choice

When more than one active employee fills a role, the system SHALL NOT choose silently. The plan SHALL list the candidates and remain blocked until the request names an employee for each such step; the named employee SHALL be active and have that role in the same scope.

#### Scenario: Ambiguous role is listed

- **GIVEN** two active employees with the same role
- **WHEN** a plan is requested without an assignment
- **THEN** the plan is blocked and lists both candidates for that role

#### Scenario: An explicit assignment resolves it

- **GIVEN** the same two employees and a plan request that names one for the step
- **THEN** the plan assigns the named employee and is not blocked by that role

#### Scenario: A wrong assignment is refused

- **WHEN** the request names an employee who is inactive, in another scope, or has another role
- **THEN** it fails with `INVALID_INPUT` naming the employee and step

### Requirement: Confirmation creates one task per step

The system SHALL create a project and exactly one task per workflow step only after `workforce.project.start` is called with a plan id. Each task SHALL record the project, the step key, the task template, the role, the chosen employee, the status `pending`, and its dependencies. The project and tasks SHALL be written in one transaction.

#### Scenario: Start creates the project and tasks

- **GIVEN** a valid, unblocked plan with three steps
- **WHEN** `workforce.project.start` is called with the plan id
- **THEN** one project and three pending tasks are created
- **AND** each task names its employee and step key

#### Scenario: Dependencies are wired to task ids

- **GIVEN** a plan where "build" depends on "design"
- **WHEN** the plan is started
- **THEN** the "build" task depends on the created "design" task id

#### Scenario: A blocked plan starts nothing

- **GIVEN** a blocked plan
- **WHEN** start is called
- **THEN** it fails with `INVALID_INPUT` and creates nothing

#### Scenario: An unknown plan starts nothing

- **WHEN** start is called with a plan id that does not exist
- **THEN** it fails with `INVALID_INPUT` and creates nothing

### Requirement: Repeated start creates no duplicates

The system SHALL derive a request key from the workspace, scope, workflow, workflow hash and project name and SHALL hold it unique per project. Repeating the same start SHALL return the existing project and its tasks, and SHALL create neither a second project nor a second task. A used plan SHALL return its existing project rather than fail.

#### Scenario: Repeat the start

- **GIVEN** a started project
- **WHEN** the same plan is started again
- **THEN** the existing project and tasks are returned
- **AND** the task count is unchanged

#### Scenario: A new identical plan finds the project

- **GIVEN** a started project
- **WHEN** a new plan is requested for the same scope, workflow, hash and name
- **THEN** the plan reports the existing project and offers no new tasks

### Requirement: Local and explicit

The system SHALL keep plans, projects and tasks machine-local and SHALL change them only through explicit `workforce.project.*` operations. Queries SHALL never plan, start, create, run, or write anything, and no operation SHALL write a repository or project fact.

#### Scenario: Query is read-only

- **WHEN** `workforce.project.list`, `workforce.project.get`, or `workforce.task.list` is called
- **THEN** no plan, project, or task is created or changed
