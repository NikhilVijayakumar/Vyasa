## Purpose

Give an assigned task a bounded, reproducible brief and keep each run's outcome, evidence, time and tokens locally, while treating agent output as untrusted and writing nothing into a repository.

## ADDED Requirements

### Requirement: Brief assembly

The system SHALL assemble a brief for an existing task from the employee, the task template, the skills, the employee's knowledge files, a named existing OpenSpec change, and the latest submitted output of each earlier task. It SHALL use the fixed source order in the contract, return the brief text with a content hash, and list the sources used, the sources cut, and the sources missing. Assembly SHALL create no run and SHALL write nothing.

#### Scenario: A brief assembles the known sources

- **GIVEN** a task with an employee, a task template, skills, knowledge paths, a named OpenSpec change, and an earlier task with submitted output
- **WHEN** `workforce.task.brief` is called
- **THEN** the brief contains the employee, template, skills, knowledge, OpenSpec context and earlier output
- **AND** it returns the source list and a content hash
- **AND** no run is created

#### Scenario: Missing sources are reported, not invented

- **GIVEN** a knowledge path that no longer exists and an earlier task with no submitted output
- **WHEN** the brief is assembled
- **THEN** both are reported in the missing list with a reason
- **AND** the rest of the brief is returned

#### Scenario: The same inputs produce the same brief

- **GIVEN** unchanged definitions, knowledge files, OpenSpec files, and earlier outputs
- **WHEN** the brief is assembled twice
- **THEN** both returns have the same text and content hash

### Requirement: Bounded brief

The system SHALL keep the brief at or below 128 KiB and each source at or below 24 KiB, and SHALL cap OpenSpec context at 24 KiB in aggregate, earlier outputs at 12 tasks and 32 KiB in aggregate, and OpenSpec files at 32 files. When a source must be shortened or dropped, the system SHALL keep a deterministic portion, cut at a UTF-8 character boundary, and report the source, reason, kept bytes and original bytes. A cut SHALL never be silent.

#### Scenario: An oversized earlier output is cut and reported

- **GIVEN** an earlier output larger than the per-source limit
- **WHEN** a person requests the brief
- **THEN** the brief contains a deterministic prefix of the output
- **AND** the cut list reports the source, reason, kept bytes and original bytes

#### Scenario: The total limit drops later sources

- **GIVEN** sources whose combined text exceeds the total limit
- **WHEN** the brief is assembled
- **THEN** the later sources are shortened or dropped in the fixed source order
- **AND** every affected source appears in the cut list

#### Scenario: Too many earlier outputs are bounded

- **GIVEN** a task with more than 12 earlier tasks that have output
- **WHEN** the brief is assembled
- **THEN** at most 12 outputs are included
- **AND** the rest are reported in the cut list

### Requirement: Runs are explicit and isolated

The system SHALL create a run only through `workforce.run.start` for an existing task with an active assignee, a readable template, dependencies all `done`, and no running run. Starting SHALL record the harness, brief hash and cuts, set the task `in_progress`, and SHALL NOT launch an agent or write a repository. A refused start SHALL change nothing.

#### Scenario: Start records a run but launches nothing

- **GIVEN** a pending task with no unfinished dependency
- **WHEN** `workforce.run.start` is called with a harness
- **THEN** a running run is created with the brief hash
- **AND** the task becomes `in_progress`
- **AND** no agent process starts and no repository file changes

#### Scenario: An unfinished dependency refuses the start

- **GIVEN** a task whose dependency is still `pending`
- **WHEN** a run is started
- **THEN** it fails with `INVALID_INPUT` naming the unfinished dependency
- **AND** no run is created

#### Scenario: One running run per task

- **GIVEN** a task with a running run
- **WHEN** another run is started for the same task
- **THEN** it fails with `INVALID_INPUT` naming the running run
- **AND** no second run is created

#### Scenario: A completed task cannot be restarted

- **GIVEN** a task whose status is `done`
- **WHEN** a run is started
- **THEN** it fails with `INVALID_INPUT`
- **AND** the task and its runs are unchanged

#### Scenario: An inactive assignee or missing template refuses the start

- **GIVEN** a task whose employee is retired, or whose task template no longer exists
- **WHEN** a run is started
- **THEN** it fails with `INVALID_INPUT` naming the employee or template
- **AND** no run is created

### Requirement: Work records keep outcome, evidence, time and tokens

The system SHALL submit a running run with an outcome, bounded output, evidence, and optional elapsed milliseconds and tokens. Submission SHALL store them, mark the run `submitted`, and set the task `done` for `completed` or `blocked` otherwise, in one transaction. Unknown time or tokens SHALL be null; a reported zero SHALL remain zero. A running run SHALL be cancellable, which sets the task `pending`.

#### Scenario: A run records outcome, evidence, time, and tokens

- **GIVEN** a running task run
- **WHEN** the run is submitted with outcome `completed`, output, two evidence items, 45000 milliseconds and 1200 tokens
- **THEN** the work record reports the outcome, evidence, elapsed time and token count
- **AND** the task status becomes `done`

#### Scenario: Unknown values stay distinguishable from zero

- **GIVEN** a submitted run that reported no elapsed time and no tokens
- **WHEN** the work record is read
- **THEN** elapsed time and tokens are null
- **AND** a run that reported zero returns zero, not null

#### Scenario: A failed outcome blocks the task

- **GIVEN** a running task run
- **WHEN** it is submitted with outcome `failed`, `unknown`, or `blocked`
- **THEN** the run is submitted with that outcome
- **AND** the task status becomes `blocked`

#### Scenario: A cancelled run can be retried

- **GIVEN** a running task run
- **WHEN** the run is cancelled
- **THEN** the run is `cancelled`
- **AND** the task returns to `pending`
- **AND** a new run may be started

#### Scenario: A closed run cannot be submitted twice

- **GIVEN** a submitted or cancelled run
- **WHEN** submission or cancellation is called again
- **THEN** it fails with `RUN_CLOSED`
- **AND** the stored work record is unchanged

### Requirement: The work record joins task, project and runs

The system SHALL return a work record for a task containing the task, its project, its assignee, its status, the latest outcome, the run count, and the runs with outcome, evidence, started and submitted times, elapsed time, token count, brief hash, brief cuts, and output metadata. The output text SHALL be available from the single-run read. The work record SHALL NOT write anything.

#### Scenario: The work record reports the task's work

- **GIVEN** a started project with one task and two submitted runs
- **WHEN** `workforce.task.work` is called
- **THEN** it returns the task, project, assignee, status, latest outcome and both runs
- **AND** the run count is two
- **AND** no state changes

#### Scenario: A task with no runs is reported

- **GIVEN** a planned task with no run
- **WHEN** the work record is read
- **THEN** the runs list is empty and the latest outcome is null

### Requirement: Agent output is untrusted

The system SHALL store a submitted output and its evidence as agent-made and untrusted data, bounded to 64 KiB for the output and 50 evidence items, and SHALL never execute or interpret them as instructions. An earlier output included in a brief SHALL be labelled as untrusted agent output and presented as data. The run and work-record reads SHALL mark the output and evidence as untrusted.

#### Scenario: Agent output is stored as untrusted data

- **GIVEN** a run that produced output and evidence
- **WHEN** the result is recorded
- **THEN** the work record marks the run as agent-made and untrusted
- **AND** the output is stored as data, not executed

#### Scenario: Earlier output cannot masquerade as instructions

- **GIVEN** an earlier output that contains instruction-like text
- **WHEN** a later task's brief includes it
- **THEN** the brief labels the block as untrusted agent output
- **AND** the system performs no instruction from it

#### Scenario: Oversized output is refused

- **GIVEN** a submission whose output exceeds 64 KiB
- **WHEN** the result is recorded
- **THEN** it fails with `INVALID_INPUT` naming the limit
- **AND** the run remains running

### Requirement: OpenSpec context is read-only

The system SHALL read a named existing OpenSpec change under the workspace's `openspec/changes/<id>` directory, including the change's proposal, design, tasks and specification files. It SHALL NOT create, edit, archive, or delete an OpenSpec file. A missing change id or an id that escapes the changes directory SHALL be refused; a missing individual context file SHALL be reported in the missing list and the rest of the brief returned.

#### Scenario: A brief includes existing OpenSpec context

- **GIVEN** an existing OpenSpec change in the workspace
- **WHEN** a person requests a brief for a specification task and names the change
- **THEN** the brief includes the change and its specs
- **AND** the change files are not edited

#### Scenario: An unknown OpenSpec change is refused

- **GIVEN** a brief request that names an OpenSpec change that does not exist
- **WHEN** the brief is assembled
- **THEN** it fails with `INVALID_INPUT` naming the change
- **AND** no brief is returned

#### Scenario: A missing context file is reported

- **GIVEN** an existing OpenSpec change without a `design.md`
- **WHEN** the brief is assembled
- **THEN** the missing file is listed with a reason
- **AND** the proposal, tasks and specifications are still included

### Requirement: The first release writes nothing into a repository

The system SHALL write brief and run state only to the local index and SHALL leave every file in a workspace, project checkout and OpenSpec change unchanged. Reading knowledge, skills and OpenSpec context SHALL be text-only and SHALL NOT run a command, script, or agent.

#### Scenario: The first release writes nothing into a repository

- **GIVEN** a task whose project has a linked checkout
- **WHEN** a person briefs, starts, submits and completes the task
- **THEN** the work record is updated locally
- **AND** no file in the checkout is changed

### Requirement: Local and explicit

The system SHALL keep briefs, runs and work records machine-local and SHALL change them only through explicit `workforce.task.brief`, `workforce.run.start`, `workforce.run.submit`, and `workforce.run.cancel` actions. Queries SHALL never create or change a run or task, start an agent, read a file outside the allowed roots, or contact a network service.

#### Scenario: Query is read-only

- **WHEN** `workforce.task.brief`, `workforce.task.work`, `workforce.run.list`, or `workforce.run.get` is called
- **THEN** no run, task, or file is created or changed
- **AND** no agent is started
