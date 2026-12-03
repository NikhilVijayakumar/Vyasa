## REMOVED Requirements

### Requirement: Activity is a decision with a suggestion

**Reason**: Activity is derived from the last commit and last file change against the workspace window, so there is nothing to decide for every repository and no suggestion to make.

**Migration**: Replaced by "Activity from evidence" and "Workspace activity window".

## ADDED Requirements

### Requirement: Activity from evidence

The Activity tab SHALL show each repository's effective activity with its source (the owner's mark, or the evidence: the newest of the last commit and the last file change) and the age of that evidence, SHALL list the repositories whose mark disagrees with the evidence, and SHALL let the user clear a mark so the automatic result applies again, for one repository or for all overrides. Figures, filters and rules SHALL use the effective activity.

#### Scenario: Automatic result

- **GIVEN** an unmarked repository with a commit 3 days ago and the default window
- **THEN** it is shown active, with the source "evidence" and the reason "last commit 3 days ago"

#### Scenario: Unknown

- **GIVEN** a repository with no commit and no file change time
- **THEN** it is shown as unknown activity, not as inactive

#### Scenario: Override disagrees

- **GIVEN** a repository marked active whose newest evidence is 40 days old, window 14
- **THEN** it is listed under overrides that disagree, with the reason "no commit or file change for 40 days (window 14)"

#### Scenario: Clear an override

- **WHEN** the user clears the mark of a repository
- **THEN** its activity is derived again and the figures update

#### Scenario: Clear all overrides

- **WHEN** the user clears all overrides and confirms the count
- **THEN** every mark is cleared and the figures update

### Requirement: Workspace activity window

The workspace page SHALL show the activity window of the workspace in days (default 14) and let the user change it between 1 and 3650 days; the new value SHALL apply to every figure after the facts reload, and the Analysis filter bar SHALL show the window of the selected workspace.

#### Scenario: Default window

- **WHEN** the user opens a workspace with no setting
- **THEN** the window shows 14 days

#### Scenario: Change the window

- **GIVEN** unmarked repositories whose newest evidence is 20 days old
- **WHEN** the user sets the window to 30 and opens Analysis
- **THEN** those repositories are active

#### Scenario: Invalid value

- **WHEN** the user enters 0 or a non-number
- **THEN** the field is refused with a message and nothing is saved

#### Scenario: Older backend

- **GIVEN** the backend does not advertise `workspace_settings`
- **THEN** the window field is not shown and activity shows the mark only

### Requirement: Activity rules compare the mark with the evidence

The rules "marked active but idle" and "marked inactive but recently active" SHALL compare the owner's mark with the evidence using the workspace window, SHALL be unknown when there is no evidence, and SHALL give the evidence age and the window as the reason. The rule "active or inactive not decided" SHALL NOT exist.

#### Scenario: Idle

- **GIVEN** a repository marked active with evidence 40 days old, window 14
- **THEN** it fails "marked active but idle"

#### Scenario: Recent

- **GIVEN** a repository marked inactive with evidence 3 days ago, window 14
- **THEN** it fails "marked inactive but recently active"

#### Scenario: No evidence

- **GIVEN** a marked repository with no evidence
- **THEN** both rules are unknown for it, never failed
