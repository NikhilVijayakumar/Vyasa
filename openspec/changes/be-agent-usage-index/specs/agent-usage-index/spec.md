## ADDED Requirements

### Requirement: Refresh reads agent logs into the index

The system SHALL provide `usage.refresh`, which reads the local logs of Claude Code, Codex and OpenCode and stores token counts per agent, session, day and model. It SHALL only read the logs, SHALL re-read only sources whose size or modification time changed, and SHALL report per agent a status (`ok`, `no_data`, `unavailable`), records read and records skipped.

#### Scenario: First refresh

- **GIVEN** logs exist for Claude Code and Codex
- **WHEN** `usage.refresh` runs
- **THEN** usage is stored for both and each agent reports `ok` with its record count

#### Scenario: Unchanged logs

- **WHEN** `usage.refresh` runs again with no log change
- **THEN** no source is re-read and totals are unchanged

#### Scenario: Missing or unreadable agent

- **GIVEN** an agent has no log location on this machine
- **WHEN** `usage.refresh` runs
- **THEN** that agent reports `unavailable` and the others are refreshed

#### Scenario: Malformed records

- **GIVEN** a log has lines that are not valid or lack token fields
- **WHEN** `usage.refresh` runs
- **THEN** those records are skipped and counted, valid records are stored, and nothing is executed

### Requirement: Token counts are normalized and counted once

The system SHALL store input excluding cached input, cache read, cache write and output including reasoning, for every agent. A model call that an agent logs more than once SHALL count once. Codex cumulative totals SHALL be stored as per-event increases.

#### Scenario: Duplicate call

- **GIVEN** a Claude Code log with the same message identifier twice
- **THEN** its tokens are counted once

#### Scenario: Cached input

- **GIVEN** a Codex event with 100 input tokens of which 40 are cached
- **THEN** stored input is 60 and cache read is 40

### Requirement: Usage is attributed to a project by folder

The system SHALL attribute usage to the project of the indexed checkout whose folder equals the session folder or is its nearest ancestor. Usage matching no checkout SHALL be reported as unmapped. Attribution SHALL be recomputed on every refresh.

#### Scenario: Subfolder session

- **GIVEN** a checkout at `/w/app` and a session in `/w/app/ui`
- **THEN** the usage belongs to the project of `/w/app`

#### Scenario: Unknown folder

- **GIVEN** a session in a folder no checkout contains
- **THEN** its usage appears under unmapped and in the overall total

### Requirement: Query groups usage

The system SHALL provide `usage.query` grouping by `project`, `workspace`, `agent`, `model` or `day`, optionally limited by `from`/`to` dates, `agent`, `workspace`, `project_id` and the project filters of `project.search`. Each group SHALL carry input, output, cache read, cache write, total tokens, session count, estimated cost and last used time, ordered by total tokens descending then key, with pagination. A project filter SHALL exclude unmapped usage.

#### Scenario: Group by repo

- **WHEN** `usage.query` is called with `group_by` `project`
- **THEN** one group per project with usage, plus an unmapped group, each with the fields above

#### Scenario: Date range

- **WHEN** `from` and `to` are given
- **THEN** only days in that inclusive range count

#### Scenario: Invalid input

- **WHEN** `group_by` is not one of the five values, or a date is invalid, or an unknown field is sent
- **THEN** the call fails with `INVALID_INPUT`

### Requirement: Cost is an estimate

The system SHALL use the cost an agent recorded when present; otherwise price tokens by model from the bundled table; a model not in the table SHALL have tokens and a null cost. The result SHALL state that cost is estimated and how many tokens were unpriced.

#### Scenario: Unknown model

- **GIVEN** usage for a model absent from the pricing table and no recorded cost
- **THEN** the group shows its tokens, null cost for that usage, and an unpriced token count

### Requirement: Summary and freshness

The system SHALL provide `usage.summary`: overall totals, per-agent status and coverage (first and last day), and the time of the last refresh, or null if never refreshed. Queries SHALL read only the index.

#### Scenario: Never refreshed

- **WHEN** `usage.summary` is called before any refresh
- **THEN** totals are zero and the last refresh time is null

### Requirement: Usage stays local

Usage SHALL NOT be written to a project profile, report or synchronized data, and a query SHALL NOT return a log path or session folder outside an indexed checkout.

#### Scenario: Nothing leaks

- **GIVEN** usage from a folder that is not an indexed checkout
- **WHEN** any usage action returns
- **THEN** the result contains counts only for the unmapped group and no folder or log path
