## Purpose

Let the owner describe, review, approve, run and read workspace rules from the desktop app, with approval and consent always visible.

## ADDED Requirements

### Requirement: Rules of a workspace

The app SHALL list on the workspace page the rules of that workspace with title, severity and status (draft or approved), and SHALL offer New rule, Edit and Delete, hiding the panel when the backend does not report `workspace_rules`.

#### Scenario: List and status

- **GIVEN** a workspace with one approved and one draft rule
- **THEN** both are listed with their status

#### Scenario: Older backend

- **GIVEN** a backend without `workspace_rules`
- **THEN** no rules panel is shown

### Requirement: Draft a rule with an agent

The app SHALL let the owner describe a rule and choose an installed agent, open that agent in an in-app terminal, and show the drafted rule as a draft when the agent hands it back.

#### Scenario: Draft arrives

- **GIVEN** an author run in its terminal
- **WHEN** the agent submits a valid rule
- **THEN** the rule appears in the list as a draft, ready to review

#### Scenario: No agent installed

- **GIVEN** no listed agent is installed
- **THEN** the draft action is disabled with the reason, and a rule can still be written by hand

### Requirement: Workflow view and approval

The app SHALL show a rule as an ordered step graph of tasks and skills next to an editor, SHALL show Approve only for a valid draft and name the version being approved, and SHALL show an edited rule as a draft.

#### Scenario: Approve

- **GIVEN** a valid draft shown in the workflow view
- **WHEN** the owner clicks Approve
- **THEN** the rule is shown as approved

#### Scenario: Edit withdraws

- **GIVEN** an approved rule
- **WHEN** the owner saves a changed step
- **THEN** it is shown as draft and cannot be run

#### Scenario: Approving something changed elsewhere

- **GIVEN** the rule file changed after it was loaded
- **WHEN** the owner clicks Approve
- **THEN** the app reports that the rule changed, reloads it and does not approve

### Requirement: Confirmed runs

The app SHALL show a plan summary (repositories, rules, runs, agent, skipped as fresh, and that repository content is read by the agent) and SHALL start a run only after the owner confirms it, then show progress and offer Cancel.

#### Scenario: Confirm

- **GIVEN** a plan of 17 runs with 3 skipped
- **THEN** the summary shows those numbers
- **WHEN** the owner confirms
- **THEN** the queue starts and the first repository opens in the terminal

#### Scenario: Decline

- **WHEN** the owner closes the summary without confirming
- **THEN** no run is created

#### Scenario: Cancel

- **GIVEN** a running queue
- **WHEN** the owner clicks Cancel
- **THEN** the queue stops and the terminal session can be closed

### Requirement: Results are labelled

The app SHALL show each workspace-rule result with the labels agent-made, stale or outdated where they apply, SHALL show a repository never run as unknown, SHALL never show an agent result as verified by a person, and SHALL list the findings with severity, location, evidence and recommendation.

#### Scenario: Stale result

- **GIVEN** a result older than the repository's last activity
- **THEN** it is labelled stale

#### Scenario: Never run

- **GIVEN** an approved rule not yet run for a repository
- **THEN** the repository shows unknown for that rule

### Requirement: Workspace brief

The app SHALL show on the workspace page what the workspace is focused on, what to look at and why, and which agents it needs, SHALL save them only on request, and SHALL preselect the first installed needed agent when drafting or running rules.

#### Scenario: Save the brief

- **GIVEN** a workspace page
- **WHEN** the owner writes a focus and a what-and-why, ticks two agents and saves
- **THEN** the brief is shown again after a reload

#### Scenario: Agents preselected

- **GIVEN** a workspace that needs `claude` and `codex`, only `codex` installed
- **THEN** the draft and run dialogs preselect `codex`

### Requirement: Agent terminal in the workspace

The app SHALL open an installed coding agent in the workspace folder, in the Work screen, only for a folder the backend lists as a configured workspace root, and SHALL offer to brief the agent in one line on the workspace's context and on saving rule drafts.

#### Scenario: Open an agent

- **WHEN** the owner chooses an installed agent in the workspace brief
- **THEN** it opens bare in the workspace folder in the Work screen

#### Scenario: Unknown folder

- **WHEN** a request names a folder that is not a configured root
- **THEN** no agent starts and the request is refused

#### Scenario: Briefing

- **GIVEN** the briefing option is on
- **THEN** one line is typed to the agent with the workspace context and the command to save a draft, and it says never to approve
