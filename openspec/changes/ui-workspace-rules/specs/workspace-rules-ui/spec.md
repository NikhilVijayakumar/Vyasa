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

### Requirement: One section for the brief and the rules

The app SHALL show a workspace's brief and its rules with their workflows together in one section of the workspace page, and SHALL offer on each approved rule, and for all of them, an action that has an agent scan the repositories and verify whether the rule is applied.

#### Scenario: One section

- **GIVEN** a backend that reports workspace profiles and workspace rules
- **THEN** the workspace page shows the brief and the rules inside one section

#### Scenario: Verify one rule

- **GIVEN** an approved rule
- **WHEN** the owner chooses Scan and verify on that rule
- **THEN** the run dialog opens with only that rule selected, and nothing starts before confirmation

### Requirement: Detail analysis of workspace rules

The Analysis area SHALL have a detail view per workspace showing its brief, each rule with its status and workflow, how far each approved rule has been verified (repositories judged, passing, failing, stale, outdated, not run, and the share of judged repositories that apply it), the findings per repository, and recent runs.

#### Scenario: Coverage

- **GIVEN** an approved rule judged in 4 of 7 repositories, 2 passing and 1 failing, 1 unknown
- **THEN** the view shows judged 4 of 7 and applied in 67% of judged repositories

#### Scenario: Not verified

- **GIVEN** an approved rule no agent has judged
- **THEN** the view says it is not verified and shows no percentage

#### Scenario: Draft rule

- **GIVEN** a draft rule
- **THEN** the view shows it with its workflow and says approval is needed before an agent scans it

### Requirement: Rule detail screen

The app SHALL open a rule on its own detail screen from the workspace's rule list. There the owner sets what it applies to (technologies or languages, empty meaning every repository), its agents (role, goal, backstory) and its ordered tasks (title, description, the agent who performs it), sees the workflow drawn beside the form, and saves, approves and deletes it.

#### Scenario: Specify a crew

- **GIVEN** the detail screen of a new rule
- **WHEN** the owner adds two agents and two tasks given to different agents and sets it to apply to `electron`
- **THEN** the workflow shows each task with its agent's role and says the rule runs only on repositories that use electron

#### Scenario: Incomplete rule

- **GIVEN** an agent without a goal or a task without a description
- **THEN** Save and Approve are disabled and the screen says what is missing

#### Scenario: Removing an agent

- **GIVEN** a task given to an agent
- **WHEN** that agent is removed
- **THEN** its tasks pass to the first remaining agent

### Requirement: Only applicable rules run

The run plan SHALL show how many repository and rule pairs are not applicable, and the dashboard SHALL treat a repository a rule does not apply to as not applicable, never as a pass or unknown.

#### Scenario: Plan

- **GIVEN** a plan of 14 runs with 30 pairs not applicable
- **THEN** the confirmation shows both numbers

### Requirement: Skipped results

The app SHALL show a result an agent skipped as "Skipped: does not apply", SHALL leave it out of the repositories counted for the rule's verification, and SHALL treat it in the dashboard as not applicable.

#### Scenario: Skipped

- **GIVEN** a repository where the agent skipped the rule
- **THEN** the Analysis detail shows it as skipped, counts it apart from judged repositories, and the dashboard shows the rule as not applicable there

### Requirement: Skills

The app SHALL list a workspace's skills with a New skill action, open a skill on its own screen where the owner edits its title, description, instructions and files, and let each task of a rule pick the skills it uses.

#### Scenario: Create a skill and use it

- **GIVEN** the skill screen of a new skill
- **WHEN** the owner writes instructions, adds a `tokens.json` file and saves
- **THEN** the skill is listed and can be picked on a task of a rule

#### Scenario: A used skill changes

- **GIVEN** an approved rule that uses a skill
- **WHEN** the owner saves a change to the skill
- **THEN** the app says which rules are drafts again

#### Scenario: No skills yet

- **GIVEN** a workspace without skills
- **THEN** a task's skills picker says so and points to the workspace

### Requirement: Sequential workflow

The rule screen SHALL say that tasks run one after another in the given order and that one agent can do several of them.

#### Scenario: Hint

- **WHEN** the owner opens a rule
- **THEN** the workflow panel says tasks run in order
