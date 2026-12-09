## Purpose

Let a workspace define scopes, teams with ordered stages, reusable role and task templates, and approved workflows entirely in local OKF files, so delivery work can be planned later without a company service.

## ADDED Requirements

### Requirement: Scope definition

The system SHALL keep each scope as OKF markdown under `<data>/workforce/<workspace-key>/<scope-id>/scope.md` with `type: Scope`, holding an id, a name, an objective, its technologies, its team ids, and optional links to indexed projects. A scope without an objective or with an empty id SHALL be rejected by id and field, and nothing SHALL be written.

#### Scenario: Save and read a valid scope

- **GIVEN** a configured workspace root
- **WHEN** `workforce.scope.save` receives a scope with an objective and two technologies
- **THEN** the file is written under the workspace workforce folder
- **AND** `workforce.scope.get` returns the same objective and technologies

#### Scenario: Reject a missing objective

- **GIVEN** a configured workspace root
- **WHEN** `workforce.scope.save` receives a scope without an objective
- **THEN** it fails with `INVALID_INPUT` naming the objective
- **AND** no scope file is written

#### Scenario: Unknown workspace

- **WHEN** `workforce.scope.save` names a root that is not configured
- **THEN** it fails with `INVALID_INPUT` and writes nothing

### Requirement: Scope links are references, not ownership

The system SHALL store a scope's links to indexed projects as project ids and SHALL never change a project fact. A link that does not resolve to an indexed project SHALL be reported as missing when the scope is read, and SHALL NOT be silently removed. Saving or editing a scope SHALL write only under the workforce data folder.

#### Scenario: Link an indexed project

- **GIVEN** the index contains an Electron project
- **WHEN** a scope is saved with a link to that project
- **THEN** the scope records the link
- **AND** reading the project still returns the scanned facts as their owner

#### Scenario: A missing project is reported

- **GIVEN** a scope linked to a project that later leaves the index
- **WHEN** the scope is read
- **THEN** the link is reported as missing
- **AND** the rest of the scope is returned unchanged

### Requirement: Teams belong to one scope

The system SHALL keep each team as OKF markdown inside its scope folder with `type: Team`, holding an id, a name, and ordered stages. A team whose scope does not exist, or that is referenced from another scope, SHALL be rejected by id and owning scope.

#### Scenario: Add a team to a scope

- **GIVEN** a scope named "desktop"
- **WHEN** `workforce.team.save` stores a team named "electron" in that scope
- **THEN** the team is written inside the scope folder
- **AND** `workforce.scope.get` lists the team

#### Scenario: Refuse a cross-scope team

- **GIVEN** a scope named "desktop" and a scope named "games"
- **WHEN** a definition in "games" names the "electron" team owned by "desktop"
- **THEN** it fails with `INVALID_INPUT` naming the owning scope
- **AND** neither scope is changed

### Requirement: Ordered stages

The system SHALL require each team to have at least one stage, and each stage to have a name, a positive position, and the output it produces. Positions SHALL be unique within a team, and the stage list SHALL be returned in position order.

#### Scenario: Stages keep their order

- **GIVEN** a team "electron"
- **WHEN** it is saved with stages "design", "build" and "ship" at positions 1, 2 and 3
- **THEN** reading the team returns the stages in that order
- **AND** each stage names its output

#### Scenario: Refuse a duplicate position

- **GIVEN** a team with a stage at position two
- **WHEN** another stage is saved at position two
- **THEN** it fails with `INVALID_INPUT` naming the duplicate position
- **AND** the existing stage is unchanged

#### Scenario: Refuse an empty team

- **WHEN** a team is saved with no stages
- **THEN** it fails with `INVALID_INPUT` naming the missing stages
- **AND** no team file is written

### Requirement: Role template catalogue

The system SHALL provide reusable role templates inside a scope with `type: Role`, each declaring a name, a level, a goal, a responsibility, its default skills, and the level it reports to. A role template missing a required field, or naming a skill that does not exist in the workspace, SHALL be rejected by id and field.

#### Scenario: Save and reuse a role template

- **GIVEN** a scope named "desktop"
- **WHEN** a role template is saved with every required field
- **THEN** it is written inside the scope folder
- **AND** a task template can reference it by id

#### Scenario: Reject an incomplete role template

- **WHEN** a role template is saved without a goal
- **THEN** it fails with `INVALID_INPUT` naming the goal
- **AND** no role file is written

#### Scenario: Reject an unknown skill

- **WHEN** a role template names a skill that does not exist in the workspace
- **THEN** it fails with `INVALID_INPUT` naming the missing skill
- **AND** no role file is written

### Requirement: Task template catalogue

The system SHALL provide reusable task templates inside a scope with `type: TaskTemplate`, each declaring a role, an objective, an input, an output schema, acceptance criteria, a stage, a kind, and its skills. The role and stage SHALL belong to the same scope, the stage SHALL belong to a team in that scope, and the kind SHALL be one of `work`, `review`, `quality-check`, `audit`, `fix`, `documentation`, `deployment`, or `evaluate`. An invalid reference SHALL be rejected by id and field.

#### Scenario: Save and read a task template

- **GIVEN** a role template and a team stage in the same scope
- **WHEN** a task template is saved with every required field
- **THEN** it is written inside the scope folder
- **AND** reading it returns the same acceptance criteria and kind

#### Scenario: Reject an unknown role

- **WHEN** a task template names a role that is not in its scope
- **THEN** it fails with `INVALID_INPUT` naming the unknown role
- **AND** no task file is written

#### Scenario: Reject an unknown stage or kind

- **WHEN** a task template names a stage outside its scope or a kind outside the allowed set
- **THEN** it fails with `INVALID_INPUT` naming the field
- **AND** no task file is written

### Requirement: Skills are shared text and never executed

The system SHALL reuse the workspace skill library for role and task template skill references and SHALL never execute a skill. A skill reference SHALL be stored as a skill id, and a missing skill SHALL make the referencing definition invalid rather than being dropped.

#### Scenario: A skill is referenced, not copied

- **GIVEN** a workspace skill named "okf-capture"
- **WHEN** a task template lists that skill
- **THEN** the task template records the skill id
- **AND** the skill instructions and files are unchanged

#### Scenario: A skill is never run

- **GIVEN** a skill whose attached file is a script
- **WHEN** a definition that references it is saved or read
- **THEN** Vyasa runs no command from the skill
- **AND** the script content is treated as text

### Requirement: Workflow definition

The system SHALL keep each workflow as OKF markdown inside its scope folder with `type: Workflow`, holding an id, a name, a kind, and ordered steps. Each step SHALL have a unique key, a task template from the same scope, and dependencies on earlier steps only. A workflow with no steps, a repeated key, a missing dependency, a later-step dependency, or a task template from another scope SHALL be rejected by id and field.

#### Scenario: Define a workflow in order

- **GIVEN** a scope with task templates "design", "build" and "ship"
- **WHEN** a workflow is saved with those steps in order
- **THEN** reading it returns the same order and dependencies
- **AND** it records its kind

#### Scenario: Refuse a later-step dependency

- **GIVEN** a workflow whose steps are "design" then "build"
- **WHEN** "design" is set to depend on "build"
- **THEN** it fails with `INVALID_INPUT` naming the later-step dependency
- **AND** the workflow is unchanged

#### Scenario: Refuse a repeated step key

- **GIVEN** a workflow with a step key "build"
- **WHEN** another step with key "build" is added
- **THEN** it fails with `INVALID_INPUT` naming the repeated key
- **AND** the workflow is unchanged

#### Scenario: Refuse an empty workflow

- **WHEN** a workflow is saved with no steps
- **THEN** it fails with `INVALID_INPUT` naming the missing steps
- **AND** no workflow file is written

### Requirement: Workflow approval bound to one version

The system SHALL treat a workflow as approved only when a stored approval matches the hash of its current version, where the version includes the workflow file and every referenced task template, role template and skill. `workforce.workflow.approve` SHALL require the hash the caller saw and SHALL fail when it differs. Any edit to the workflow or a referenced definition SHALL make the workflow `draft` again without any other action.

#### Scenario: Approve what was seen

- **GIVEN** a draft workflow with version hash H
- **WHEN** `workforce.workflow.approve` is called with H
- **THEN** the workflow is listed as `approved` with the approval time

#### Scenario: Editing the workflow withdraws approval

- **GIVEN** an approved workflow
- **WHEN** a step is changed
- **THEN** the workflow is `draft`

#### Scenario: Editing a referenced definition withdraws approval

- **GIVEN** an approved workflow whose step uses a task template and a skill
- **WHEN** the task template or the skill changes
- **THEN** the workflow is `draft` until approved again

#### Scenario: Approving a stale hash

- **GIVEN** a workflow changed after the caller read it
- **WHEN** approval is called with the old hash
- **THEN** it fails with `INVALID_INPUT` and the workflow stays `draft`

### Requirement: Copy a scope explicitly

The system SHALL let a person copy a scope and its definitions from another configured workspace into the current workspace. The copy SHALL be additive and all-or-nothing, SHALL refuse when any copied id already exists in the destination, SHALL keep the copied ids, and SHALL leave the source workspace unchanged. Project links in the copy SHALL be reported later against the destination index.

#### Scenario: Copy a scope

- **GIVEN** a scope "desktop" in workspace A and no workforce in workspace B
- **WHEN** `workforce.scope.copy` copies "desktop" from A to B
- **THEN** workspace B has the same scope, teams, roles, tasks and workflows
- **AND** workspace A is unchanged

#### Scenario: Refuse an existing id

- **GIVEN** a destination workspace that already has the scope id
- **WHEN** the copy is attempted
- **THEN** it fails with `INVALID_INPUT` naming the existing id
- **AND** nothing is written in the destination

### Requirement: Stable identifiers

The system SHALL assign each scope, team, role, task template and workflow an identifier made of a readable slug and a local sequence stored in the index, SHALL keep that identifier for the life of the record, and SHALL never reuse an identifier after the record is deleted or retired. A rename SHALL NOT change the identifier.

#### Scenario: Identifier is stable across a rename

- **GIVEN** a saved role "spec-author" with identifier `desktop-spec-author-1`
- **WHEN** its name is changed to "specification-author"
- **THEN** the identifier remains `desktop-spec-author-1`

#### Scenario: A deleted identifier is not reused

- **GIVEN** a deleted role with identifier `desktop-spec-author-1`
- **WHEN** a new role of the same kind is created
- **THEN** it receives a new identifier
- **AND** the deleted identifier points to no record

### Requirement: Local and explicit

The system SHALL keep workforce definitions, identifiers and approvals machine-local and SHALL change them only through explicit `workforce.*` operations. Queries SHALL never create, edit, delete, approve, copy or execute anything, and SHALL never start an agent.

#### Scenario: Query is read-only

- **WHEN** `workforce.scope.list` or `workforce.workflow.get` is called
- **THEN** no file is written and no record changes
