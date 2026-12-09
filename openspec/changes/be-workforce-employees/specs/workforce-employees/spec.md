## Purpose

Let a workspace create local AI employees that instantiate a role in a team, with skills, knowledge references, a reporting line and a retirement lifecycle, and no sign-in.

## ADDED Requirements

### Requirement: Employee record

The system SHALL keep each AI employee as OKF markdown under `<data>/workforce/<workspace-key>/<scope-id>/employees/<employee-id>.md` with `type: Employee`, holding the fields in the contract, with a status of `active` or `retired` and a team and role in the same scope.

#### Scenario: Create an employee from a role

- **GIVEN** a scope with a team and a role template
- **WHEN** `workforce.employee.save` receives an employee with a name, goal, backstory, two skills and two knowledge paths
- **THEN** the employee file is written inside the scope
- **AND** `workforce.employee.get` returns the same role, team, skills and knowledge paths

#### Scenario: Unknown role or team

- **WHEN** an employee names a role or team that is not in its scope
- **THEN** it fails with `INVALID_INPUT` naming the missing record
- **AND** no employee file is written

#### Scenario: Cross-scope reference

- **GIVEN** a role in scope "games"
- **WHEN** an employee in scope "desktop" names that role
- **THEN** it fails with `INVALID_INPUT` naming the owning scope
- **AND** no employee file is written

### Requirement: No sign-in or credentials

The system SHALL NOT define or accept a password, e-mail, remote identity, token, or sign-in field on an employee. An unknown field, including any of those, SHALL cause the save to fail rather than being stored.

#### Scenario: A credential field is refused

- **WHEN** an employee is saved with a `password`, `email`, `token`, or `sign_in` field
- **THEN** it fails with `INVALID_INPUT` naming the field
- **AND** no employee file is written

#### Scenario: A stored employee has no authentication

- **GIVEN** a created employee
- **WHEN** the employee is read
- **THEN** it has no password, e-mail, remote identity, token, or sign-in field
- **AND** no authentication attempt is possible

### Requirement: Reporting line

The system SHALL accept a manager as another employee id in the same scope or as empty. A self-report, a manager outside the scope, a manager whose status is `retired`, or a reporting line that creates a cycle SHALL be rejected by id and reason.

#### Scenario: A valid reporting line

- **GIVEN** an active employee "grace" and an active employee "ada"
- **WHEN** "ada" is saved with "grace" as manager
- **THEN** "ada" reports to "grace"
- **AND** reading "ada" returns the manager id

#### Scenario: A reporting cycle is refused

- **GIVEN** "ada" reports to "grace"
- **WHEN** "grace" is saved with "ada" as manager
- **THEN** it fails with `INVALID_INPUT` naming the cycle
- **AND** both employees are unchanged

#### Scenario: A retired manager is refused

- **GIVEN** a retired employee "grace"
- **WHEN** a new employee names "grace" as manager
- **THEN** it fails with `INVALID_INPUT` naming the inactive manager
- **AND** the new employee is not written

### Requirement: Skills and knowledge references

The system SHALL store skill ids that exist in the workspace skill library and knowledge paths as relative references to the OKF bundle or project documentation. An unknown skill SHALL be rejected. An absolute path, a path that escapes the workspace or data folder, or a path with a symlink outside it SHALL be rejected. A valid path that no longer exists SHALL be reported as missing when the employee is read, not silently removed.

#### Scenario: Unknown skill

- **WHEN** an employee names a skill that does not exist
- **THEN** it fails with `INVALID_INPUT` naming the skill
- **AND** no employee file is written

#### Scenario: An escaping path is refused

- **WHEN** an employee names an absolute knowledge path or a path containing `..` that resolves outside the workspace and data folder
- **THEN** it fails with `INVALID_INPUT` naming the path
- **AND** nothing is written

#### Scenario: A missing knowledge path is reported

- **GIVEN** an employee whose knowledge path later disappears
- **WHEN** the employee is read
- **THEN** the path is reported as missing
- **AND** the rest of the employee is returned unchanged

### Requirement: Retirement preserves history

The system SHALL let a person retire an employee by id. Retirement SHALL set the status to `retired` and record the time, and SHALL NOT delete the employee file, its identifier, or any project, task, run, or evidence already recorded for it. A retired employee SHALL remain readable, SHALL NOT be assignable, and SHALL NOT be accepted as a manager.

#### Scenario: Retire and keep the record

- **GIVEN** an active employee
- **WHEN** `workforce.employee.retire` is called
- **THEN** the status becomes `retired` with a retirement time
- **AND** the employee is still readable

#### Scenario: History is not deleted

- **GIVEN** an employee with existing projects, tasks, runs, or evidence
- **WHEN** the employee is retired
- **THEN** those records remain readable and still name the employee id

#### Scenario: Retire twice

- **GIVEN** a retired employee
- **WHEN** retirement is called again
- **THEN** it fails with `INVALID_INPUT` and the record is unchanged

### Requirement: Stable employee identifiers

The system SHALL assign an employee identifier made of the scope id, a readable slug, and a local sequence stored in the index, SHALL keep it across renames, and SHALL never reuse it after retirement.

#### Scenario: Rename keeps the id

- **GIVEN** an employee with identifier `desktop-spec-author-1`
- **WHEN** the employee's name is changed
- **THEN** the identifier remains `desktop-spec-author-1`

#### Scenario: A retired id is not reused

- **GIVEN** a retired employee with identifier `desktop-spec-author-1`
- **WHEN** a new employee is created from the same role
- **THEN** the new employee receives a new identifier
- **AND** the retired identifier still points only at the retired record

### Requirement: Local and explicit

The system SHALL keep employee records, identifiers and retirement state machine-local and SHALL change them only through explicit `workforce.employee.*` operations. Queries SHALL never create, edit, retire or delete an employee, and SHALL never start an agent or read a knowledge path's content.

#### Scenario: Query is read-only

- **WHEN** `workforce.employee.list` or `workforce.employee.get` is called
- **THEN** no file is written and no employee changes
