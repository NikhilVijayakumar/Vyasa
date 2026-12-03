## ADDED Requirements

### Requirement: Each menu entry has one distinct purpose
The application SHALL offer the entries Apps, Workspaces, Work, Analysis and Settings, in that order, and each SHALL show a different screen with a one-line description of what it is for.

#### Scenario: Entries differ
- **WHEN** the user opens each entry in turn
- **THEN** each shows its own screen and description, and no two show the same list with different titles

### Requirement: Manage workspaces
The Workspaces screen SHALL let the user add a workspace folder, list the configured workspaces with their folder, accessibility and name, rename one, and scan one or all of them, and SHALL show an empty state that says how to add the first workspace when none is configured.

#### Scenario: First start
- **GIVEN** no workspace is configured
- **THEN** the screen says no workspace exists yet and offers Add workspace

#### Scenario: Select a workspace
- **WHEN** the user selects a workspace
- **THEN** its projects are listed

### Requirement: Open a project in a coding agent from its workspace
The Workspaces screen SHALL let the user open a workspace, search and filter its projects, select a project to see its details, and choose a coding agent for it; starting the agent SHALL move the window to Work.

#### Scenario: Start an agent
- **GIVEN** a workspace with an indexed project
- **WHEN** the user selects the project and chooses a coding agent
- **THEN** the agent starts in the project's folder and the Work screen shows it

### Requirement: Work shows what is running, clearly labelled
The Work screen SHALL contain no search, add or start controls of its own and SHALL show one tab for each running coding agent or app. An agent tab SHALL be labelled with the project and the agent (for example "my-project / Claude Code"), and an app tab with the app's name, never with the program's own name.

#### Scenario: Labels
- **GIVEN** an agent running for project "billing" and an app named "ComfyUI"
- **THEN** the tabs read "billing / Claude Code" and "ComfyUI", each marked as an agent or an app

#### Scenario: Starting an app
- **WHEN** the user starts an app on the Apps screen
- **THEN** the window moves to Work and shows the app's tab

### Requirement: Analysis views
The Analysis entry SHALL contain the sub-entries Technologies, Spec-driven and Token usage; Technologies SHALL list projects by technology, Spec-driven SHALL list projects that have spec-driven markers, and Token usage SHALL state that no data is available until the backend provides it.

#### Scenario: Token usage unavailable
- **WHEN** the user opens Token usage
- **THEN** the screen says the data is not available yet and shows no invented numbers

### Requirement: The window shows which backend it uses
The Settings screen SHALL show the backend's path, how it was found (automatic or chosen), and its version with a status indicator.

#### Scenario: Automatic backend
- **GIVEN** no backend was chosen manually
- **THEN** Settings shows the found path and that it was found automatically
