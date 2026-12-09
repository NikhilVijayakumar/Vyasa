## Purpose

Align Vyasa's local workforce schema and operations with Chakra/Samanvaya/Yojana/Kaala for run telemetry (`model`, `tokens_in`, `tokens_out`, `attempt`), shared human-and-AI assignments, sprints, task estimates/priorities, and read-only timesheet/sprint reports.

## ADDED Requirements

### Requirement: Extended run telemetry
The system SHALL accept optional `model`, `tokens_in`, and `tokens_out` on `workforce.run.submit`, SHALL automatically record sequential `attempt` numbers per task, and SHALL store `null` when values are omitted rather than `0`.

#### Scenario: Submit run with model and split tokens
- **GIVEN** a running run for a task
- **WHEN** `workforce.run.submit` is called with `model: "claude-sonnet-4"`, `tokens_in: 800`, `tokens_out: 400`, and `elapsed_ms: 36000`
- **THEN** the stored run records `model`, `tokens_in: 800`, `tokens_out: 400`, `attempt: 1`, and `duration_s: 36.0`
- **AND** omitting `tokens_in` or `tokens_out` stores `null`

### Requirement: Human assignment in shared workflows
The system SHALL accept `"human"` (or `"human:<name>"` up to 80 chars) as an explicit assignment in `workforce.project.plan` without requiring an AI employee record, and SHALL allow `workforce.run.start` and `workforce.run.submit` on human-assigned tasks.

#### Scenario: Plan assigns a human step alongside AI steps
- **GIVEN** an approved workflow with a `spec` step and an `impl` step
- **WHEN** `workforce.project.plan` is called with `assignments: {"spec": "human"}`
- **THEN** the `spec` step is assigned to `"human"` and is not reported in `missing_roles`
- **AND** starting the project creates the `spec` task with `assignee_id: "human"`

### Requirement: Sprints and task planning metadata
The system SHALL support optional `estimate_h` (0 to 1000) and `priority` (1 to 5) on `workforce_tasks`, optional `retry_max`, `reviewer_role_id`, and `validation_rules` on `TaskTemplate`, and local sprints (`planned`, `active`, `closed`) with at most one active sprint per scope and unfinished-task rollover on close.

#### Scenario: Create, start, and close a sprint with rollover
- **GIVEN** two planned sprints S1 and S2 in a scope and a pending task assigned to S1
- **WHEN** S1 is started and later closed with `carry_to: S2`
- **THEN** S1 becomes `closed` and the unfinished task moves to S2

### Requirement: Read-only timesheet and sprint reports
The system SHALL provide read-only `workforce.report.timesheet` (`group_by: person | task | sprint`) and `workforce.report.sprint` aggregating hours (`elapsed_ms / 3600000`) and tokens across submitted runs without writing any state.

#### Scenario: Timesheet aggregates AI and human hours and tokens
- **GIVEN** submitted runs for both an AI employee and `"human"`
- **WHEN** `workforce.report.timesheet` is called with `group_by: "person"`
- **THEN** each assignee reports total `hours`, `tokens_in`, `tokens_out`, and `run_count`
- **AND** no file or table is modified
