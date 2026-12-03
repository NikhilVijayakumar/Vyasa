## Purpose

Show token usage and estimated cost of all coding agents across the whole indexed workspace, from several perspectives, with tables and charts and optional saved filters.

## ADDED Requirements

### Requirement: Workspace-wide perspectives

The Analysis view SHALL open on the whole workspace, with no filter applied, and offer the perspectives Overview, By repo, By agent, By model, By time and By workspace. Each perspective SHALL show a table and a chart of the same data, with input, output, cache read and write, total tokens, sessions, last used and estimated cost.

#### Scenario: Open the view

- **WHEN** the user opens Analysis or Token usage
- **THEN** the Overview shows total tokens, estimated cost, sessions and repositories with usage, a daily trend and the top repositories, for the whole workspace

#### Scenario: Change perspective

- **WHEN** the user selects By agent
- **THEN** a table and a chart with one row per agent replace the current ones, under the same filters and date range

#### Scenario: Repository detail

- **WHEN** the user selects a repository row
- **THEN** its usage by agent, by model and by day is shown, and the user can return to the list

### Requirement: Usage freshness and cost honesty

The view SHALL show when usage was last refreshed, SHALL offer a Refresh action that reads the agent logs, and SHALL state that cost is an estimate. Tokens whose model has no price SHALL be shown as unpriced, not as zero cost.

#### Scenario: Never refreshed

- **GIVEN** usage has never been refreshed
- **WHEN** the view opens
- **THEN** it says so and offers Refresh, and shows no invented numbers

#### Scenario: Refresh

- **WHEN** the user chooses Refresh
- **THEN** progress is shown, then the tables and charts update and the refresh time changes; a failure is shown as an error with the previous data kept

#### Scenario: Unavailable agent

- **GIVEN** an agent reports no data or is unavailable
- **THEN** the view lists that agent's status instead of hiding it

### Requirement: Collapsible saved filters

The view SHALL provide a filter control (icon with expand arrow) that is closed by default and opens the same filters as the Workspaces page: workspace, search text, technology, activity, origin, source code and documentation. It SHALL offer Apply, Save and Clear; active filters SHALL show as removable chips; usage outside any indexed repository SHALL be hidden while a project filter is active.

#### Scenario: Filter

- **WHEN** the user opens the control, sets a technology and applies
- **THEN** every perspective shows only usage of matching repositories and a chip names the filter

#### Scenario: Save

- **WHEN** the user saves the current filters and later reopens the application
- **THEN** the saved filters are applied when the Analysis view opens

#### Scenario: Clear

- **WHEN** the user chooses Clear
- **THEN** all fields and chips are removed and the whole workspace is shown; the saved set changes only when the user saves again

### Requirement: Date range

The By time perspective and the Overview SHALL support the ranges last 7 days, last 30 days, last 90 days and all time, and an explicit from and to date.

#### Scenario: Range

- **WHEN** the user picks last 30 days
- **THEN** only usage from the last 30 days is counted in every table and chart

### Requirement: Graceful states

The view SHALL show a loading indicator while loading, an explanation with a way forward when the index or the usage capability is unavailable, and an empty state when a filter matches nothing. Charts SHALL have text alternatives (the table) and not rely on color alone.

#### Scenario: Older backend

- **GIVEN** the backend does not advertise `agent_usage`
- **WHEN** the view opens
- **THEN** it explains that the backend must be updated and offers no Refresh

#### Scenario: Nothing matches

- **WHEN** the filters match no repository with usage
- **THEN** an empty message is shown with a Clear action

### Requirement: Input stays checked

The main process SHALL build every usage request from validated values; the renderer SHALL NOT send an action name or free-form payload.

#### Scenario: Bad input

- **WHEN** a usage request has an unknown perspective, an invalid date or an invalid filter value
- **THEN** it is rejected before reaching the backend
