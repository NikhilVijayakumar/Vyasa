## Purpose

Decide whether a repository is active or inactive from its own evidence and a per-workspace window, with the owner's mark as an override.

## ADDED Requirements

### Requirement: Effective activity

The system SHALL report for each project an effective activity: the owner's mark when set; otherwise `active` when the newest of the last commit time and the last file change time lies within the activity window of the project's workspace, `inactive` when it lies outside, and `unknown` when there is no such time. The last git activity time SHALL be used only when neither of those two exists.

#### Scenario: Recent commit

- **GIVEN** an unmarked project whose last commit was 3 days ago, in a workspace with the default window
- **THEN** its effective activity is `active` and its source is `evidence`

#### Scenario: Recent file change without commits

- **GIVEN** an unmarked project with no commit record and a file changed 2 days ago
- **THEN** it is `active`

#### Scenario: Old evidence

- **GIVEN** an unmarked project whose newest commit and newest file change are 40 days old
- **THEN** it is `inactive`

#### Scenario: No evidence

- **GIVEN** an unmarked project with no commit time, no file change time and no git activity time
- **THEN** it is `unknown` with source `none`

#### Scenario: A mark wins

- **GIVEN** a project marked inactive whose last commit was yesterday
- **THEN** its effective activity is `inactive`, its source is `mark`, and `activity_mark` is `inactive`

#### Scenario: Clearing the mark

- **WHEN** `project.set_activity` is called with `auto`
- **THEN** the mark is removed and the effective activity is derived again

### Requirement: Workspace activity window

The system SHALL keep per workspace a setting `activity_days`, an integer from 1 to 3650, default 14, SHALL return it in `workspace.list`, and SHALL change it only through `workspace.set_activity_days` for a configured workspace root. The window SHALL apply to every project of that workspace.

#### Scenario: Default

- **GIVEN** a workspace with no setting
- **THEN** `workspace.list` reports `activity_days` 14

#### Scenario: Change the window

- **GIVEN** a project whose newest evidence is 20 days old, unmarked
- **WHEN** the window of its workspace is set to 30
- **THEN** its effective activity becomes `active`, and `inactive` again when set back to 14

#### Scenario: Windows are per workspace

- **GIVEN** two workspaces with windows 14 and 60 and projects with evidence 30 days old
- **THEN** the first project is `inactive` and the second `active`

#### Scenario: Invalid value

- **WHEN** the days are 0, 3651, not an integer, or the root is not a configured workspace
- **THEN** the call fails with `INVALID_INPUT` and nothing changes

### Requirement: Last file change is recorded by the scan

The scan SHALL record, with each checkout observation, the newest modification time among the files it lists (outside excluded folders), ignoring times more than one day in the future, SHALL open no file, and SHALL record no time for a failed observation. An observation made before this change has no file change time, which is unknown, never old.

#### Scenario: Newest file

- **GIVEN** a checkout whose newest file was changed at T
- **THEN** the observation records T

#### Scenario: Future times

- **GIVEN** a file with a modification time a year ahead
- **THEN** it is ignored

#### Scenario: Excluded folders

- **GIVEN** a recently changed file inside `node_modules` or `.git`
- **THEN** it does not count

#### Scenario: Older observation

- **GIVEN** an index scanned before this change
- **THEN** the file change time is unknown for those checkouts until rescanned

### Requirement: Filters and results use the effective activity

The `activity` filter of `project.search`, `analysis.repos` and `usage.query` SHALL match the effective activity, and results SHALL carry `activity` (effective), `activity_mark` (`active`, `inactive` or null) and `activity_source`. `analysis.repos` rows SHALL also carry `last_change_at` and `activity_days`.

#### Scenario: Filter

- **GIVEN** an unmarked repository with a commit yesterday
- **WHEN** `project.search` is called with `activity` `active`
- **THEN** it is returned

#### Scenario: Unknown

- **WHEN** `activity` `unknown` is requested
- **THEN** only projects with no mark and no evidence are returned
