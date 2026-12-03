## Purpose

Let a person judge the health and shape of the whole workspace from one dashboard and detailed analyses, each number leading to the repositories behind it.

## ADDED Requirements

### Requirement: One analysis area with perspectives

The desktop SHALL offer a single Analysis entry that opens on the whole workspace and shows the tabs Overview, Health, Technology, Origin, Practices, Activity, Workspace and Usage. The entries "Technologies" and "Spec-driven" SHALL no longer exist.

#### Scenario: Open Analysis

- **WHEN** the user opens Analysis
- **THEN** the Overview is shown for all repositories with no filter applied

#### Scenario: Switch tab

- **WHEN** the user selects Technology
- **THEN** the technology analysis replaces the current tab under the same filters

### Requirement: Overview dashboard

The Overview SHALL show the number of repositories, their split by activity mark, the average health, the number of repositories that need action, the most frequent issues, the adoption of README, documentation, tests, agent instructions, OpenSpec and knowledge bundle, the leading technologies, the origin split and a usage summary when available.

#### Scenario: Dashboard numbers

- **GIVEN** an indexed workspace
- **WHEN** the Overview opens
- **THEN** each figure above is shown and unknown facts are counted as unknown, not as absent

#### Scenario: Open the repositories behind a number

- **WHEN** the user selects a figure, a bar or a slice
- **THEN** the list of the repositories it counts is shown with the facts that explain them, and the user can return

### Requirement: Health rules

The Health tab SHALL evaluate each repository against fixed rules and show per rule the number of repositories that fail, pass, are unknown or are not applicable, with severity (action, attention, info) and the action it asks for. A rule SHALL be unknown, never failed or passed, when the facts it needs are unknown. A repository's health SHALL be the share of passed rules among its known, applicable action and attention rules, shown with its breakdown.

#### Scenario: Empty repository

- **GIVEN** a repository whose complete count has no code and no documentation
- **THEN** it fails "empty repository" with severity action

#### Scenario: Unknown is not a failure

- **GIVEN** a repository with a partial scan and no tests marker found
- **THEN** "no tests" is unknown for it

#### Scenario: Not applicable

- **GIVEN** a repository with no code
- **THEN** "code without tests" and "code without documentation" are not applicable

#### Scenario: Idle but marked active

- **GIVEN** a repository marked active whose last git activity is older than 90 days
- **THEN** it fails "marked active but idle"; with no git assessment the rule is unknown

#### Scenario: Health score

- **GIVEN** a repository with 8 known applicable rules, 6 passed
- **THEN** its health is 75% and the breakdown names the 2 failing rules

### Requirement: Technology, origin, workspace and practice analyses

The Technology tab SHALL group repositories by technology or by language, the Origin tab by provider, host or organization and SHALL list repositories with no remote, the Practices tab SHALL show each repository against each practice as present, absent or unknown with adoption per workspace, and the Workspace tab SHALL show size and health per workspace. Each shows a table and a chart of the same rows.

#### Scenario: By technology

- **WHEN** the user opens Technology
- **THEN** each technology shows its repositories, how many are active, its code files and the average health

#### Scenario: Local only

- **WHEN** the user opens Origin
- **THEN** repositories without a remote are listed under local only

#### Scenario: Practice matrix

- **WHEN** the user opens Practices
- **THEN** each cell is present, absent or unknown as text, and selecting a column opens the repositories that lack that practice

### Requirement: Activity analysis

The Activity tab SHALL cross the owner's activity mark with the age of the last git activity (under 30 days, 30 to 90, 90 to 180, over 180, none recorded, unknown) and SHALL list marked active but idle, marked inactive but recently active, and unmarked repositories.

#### Scenario: Cross table

- **WHEN** the user opens Activity
- **THEN** a table of mark by age bucket is shown with counts that open their repositories

### Requirement: Shared filters

The filter panel SHALL apply to every tab, offer Apply, Save and Clear with removable chips, and restore the saved filters when the area opens. Filtering SHALL be done by the backend.

#### Scenario: Filter every tab

- **WHEN** the user applies a technology filter
- **THEN** every tab shows only matching repositories and a chip names the filter

#### Scenario: Nothing matches

- **WHEN** the filters match no repository
- **THEN** an empty message with a Clear action is shown

### Requirement: Rescan hint

When git activity is unknown for active repositories, or the knowledge marker is unknown, the area SHALL say how many repositories lack those facts and offer a scan, and SHALL still show everything else.

#### Scenario: Older scan

- **GIVEN** repositories scanned before the backend update
- **WHEN** the dashboard opens
- **THEN** a banner counts them and offers a scan, and git-based rules show unknown for them

### Requirement: Graceful states

The area SHALL show loading, an explanation when the index or `repo_analysis` is missing, and text alternatives for charts. Facts SHALL be requested only through validated commands.

#### Scenario: Older backend

- **GIVEN** the backend does not advertise `repo_analysis`
- **THEN** the dashboard tabs explain that the backend must be updated and the Usage tab is unaffected

#### Scenario: Bad request

- **WHEN** a facts request carries an invalid filter value or limit
- **THEN** the main process rejects it before the backend is called
