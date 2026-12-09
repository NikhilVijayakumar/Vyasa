## Purpose

Show, for a scope, whether its linked projects still exist, which roles and workflows are ready, how its planned work is progressing, and which finished tasks lack evidence, as a read-only projection over definitions and the index.

## ADDED Requirements

### Requirement: The portfolio is a read-only projection

The system SHALL build every portfolio response from the workspace's workforce definitions, employees, workflow approvals, and the planning projects, tasks and runs at read time. It SHALL NOT store a portfolio snapshot, create or change a definition, project, task, run or repository file, refresh the index, or start an agent.

#### Scenario: A portfolio read changes nothing

- **GIVEN** a scope with linked projects, employees, an approved workflow and planned tasks
- **WHEN** `workforce.portfolio.list` and `workforce.portfolio.get` are called
- **THEN** both return their report
- **AND** no definition, index row, repository file or run is changed

#### Scenario: Repeated reads agree with unchanged inputs

- **GIVEN** unchanged definitions and an unchanged index
- **WHEN** the same portfolio is read twice
- **THEN** both reports contain the same counts, links and gaps

#### Scenario: A query does not refresh or scan

- **GIVEN** a stale index and a linked project checkout
- **WHEN** the portfolio is read
- **THEN** the reported index freshness is `stale`
- **AND** no scan, refresh or file read is started

### Requirement: A scope reports linked, resolved and missing projects

The system SHALL resolve each project id linked by a scope against the index and report the linked, resolved and missing counts. A linked project with an index row SHALL report its display name, index state and identity status. A link with no index row SHALL be reported as missing with a reason and SHALL NOT be dropped. The system SHALL NOT change any project fact.

#### Scenario: Linked projects are resolved

- **GIVEN** a scope linked to two projects that exist in the index
- **WHEN** the portfolio is read
- **THEN** both projects appear with their index state
- **AND** the linked and resolved counts are two and the missing count is zero

#### Scenario: A missing link is reported, not dropped

- **GIVEN** a scope linked to a project id that is no longer in the index
- **WHEN** the portfolio is read
- **THEN** the link appears in the missing projects with a reason
- **AND** the other linked projects are still reported

#### Scenario: A project fact is not rewritten

- **GIVEN** an indexed project linked to a scope
- **WHEN** the portfolio is read
- **THEN** reading the project afterwards returns the same index facts
- **AND** the workforce has written no project field

### Requirement: A scope reports employee and role coverage

The system SHALL report the number of active and retired employees in the scope and, for every role, whether at least one active employee fills it. A role with no active employee SHALL be listed as uncovered with a reason. The system SHALL NOT create, retire, reassign or suggest an employee automatically.

#### Scenario: Role coverage is reported

- **GIVEN** a scope with two roles, one filled by an active employee and one with only a retired employee
- **WHEN** the portfolio is read
- **THEN** the filled role is covered and the other role is uncovered
- **AND** the employee counts separate active from retired

#### Scenario: An uncovered role stays a visible gap

- **GIVEN** a scope whose only employee for a role has retired
- **WHEN** the portfolio is read
- **THEN** the role appears in the uncovered roles with a reason
- **AND** no employee is created or reassigned

### Requirement: A scope reports workflow approval readiness

The system SHALL report the number of workflows in the scope and whether each workflow's current version is approved. A workflow whose stored approval no longer matches its current version SHALL be reported as unapproved. The system SHALL NOT approve, edit or start a workflow.

#### Scenario: An edited workflow reads as unapproved

- **GIVEN** a workflow approved at one version and edited afterwards
- **WHEN** the portfolio is read
- **THEN** the workflow is counted as unapproved and named in the unapproved list
- **AND** its stored approval is unchanged

#### Scenario: Approved workflows are counted

- **GIVEN** a scope with two workflows approved at their current versions
- **WHEN** the portfolio is read
- **THEN** both are counted as approved and none is listed as unapproved

### Requirement: A scope reports task progress and missing evidence

The system SHALL count the scope's planned projects and tasks by status (`pending`, `in_progress`, `done`, `blocked`) and list finished tasks that have no evidence. A finished task SHALL mean a task whose status is `done` or `blocked`. A task SHALL be missing evidence when no submitted run for it carries at least one evidence item; the reason SHALL distinguish no submitted run from a submitted run with empty evidence. The system SHALL NOT submit, cancel or change a task or run.

#### Scenario: Task statuses are counted

- **GIVEN** a scope with tasks in each status
- **WHEN** the portfolio is read
- **THEN** each status has its count and the total equals their sum

#### Scenario: A done task with no evidence is listed

- **GIVEN** a done task whose submitted run has an empty evidence list
- **WHEN** the portfolio is read
- **THEN** the task appears in the missing evidence with the reason `no_evidence`

#### Scenario: A blocked task without a run is listed

- **GIVEN** a blocked task with no submitted run
- **WHEN** the portfolio is read
- **THEN** the task appears in the missing evidence with the reason `no_submitted_run`

#### Scenario: A pending task is not missing evidence

- **GIVEN** a pending or in-progress task that has not finished
- **WHEN** the portfolio is read
- **THEN** it is not listed as missing evidence

### Requirement: Freshness is reported, never refreshed

The system SHALL report the index freshness value (`current`, `stale`, `partial` or `unknown`) exactly as the index states it and each linked project's index state (`active`, `missing` or `inaccessible`). It SHALL NOT present a per-project freshness value the index cannot establish, and SHALL NOT scan or refresh to improve the report.

#### Scenario: Index freshness is passed through

- **GIVEN** an index whose latest run was partial
- **WHEN** the portfolio is read
- **THEN** the report states `partial`
- **AND** no refresh is attempted

#### Scenario: A project state is reported without a freshness claim

- **GIVEN** an indexed project marked missing
- **WHEN** the portfolio is read
- **THEN** the project reports state `missing`
- **AND** the report makes no per-project freshness claim

### Requirement: The portfolio is local and bounded

The system SHALL return only machine-local workforce data, with no absolute path, repository content, credential or network call. `workforce.portfolio.list` SHALL accept a limit of 1 to 200 scopes, default 100, and report whether the scope list was truncated. The missing-evidence list SHALL be capped at 100 entries and report whether it was truncated. The scope list, task counts and role coverage SHALL NOT be produced by scanning a repository.

#### Scenario: No path or repository content leaks

- **GIVEN** a scope linked to a checkout
- **WHEN** the portfolio is read
- **THEN** the response contains relative or logical identifiers only
- **AND** no repository file content is included

#### Scenario: A large portfolio is bounded

- **GIVEN** a workspace with more scopes and missing-evidence tasks than the limits
- **WHEN** the portfolio is listed and read
- **THEN** the scope list is limited and reports truncation
- **AND** the missing-evidence list is capped and reports truncation

#### Scenario: An unknown scope is refused

- **GIVEN** a portfolio request for a scope that does not exist in the workspace
- **WHEN** `workforce.portfolio.get` is called
- **THEN** it fails with `INVALID_INPUT` naming the scope
- **AND** nothing is returned as a valid portfolio
