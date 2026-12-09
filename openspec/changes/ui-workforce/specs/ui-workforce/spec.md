## Purpose

Embed a login-free Riddhi-style Workforce UI inside Vyasa (`UI/`) for managing local divisions, workflows, AI employees, projects, sprints, OpenSpec task briefs, runs, portfolio health, and Chakra bundle/sync exchange.

## ADDED Requirements

### Requirement: Login-free Workforce navigation
The system SHALL expose a `Workforce` section in Vyasa's desktop navigation scoped to the active workspace without requiring authentication, email, or a Chakra login.

#### Scenario: Open Workforce without login
- **GIVEN** a configured workspace in Vyasa UI
- **WHEN** the user selects `Workforce` in the sidebar
- **THEN** the Workforce view loads scopes and portfolio data directly via IPC without a login screen

### Requirement: Typed Workforce IPC bridge
The system SHALL validate and forward `vyasa:workforce-*` IPC requests in `UI/src/main/commands.ts` to the Python backend's `workforce.*` actions and return structured envelopes/errors without exposing host paths.

#### Scenario: IPC command validation rejects missing root
- **WHEN** a `vyasa:workforce-*` IPC channel is called without a valid `root`
- **THEN** the main process rejects the request before invoking the Python backend

### Requirement: Divisions, Workflows, AI Employees, Planning, Runs, and Chakra Bridge
The system SHALL let the user inspect and manage scopes/divisions, approve workflows, create/retire AI employees, preview/start projects (supporting both AI and `"human"` assignments), manage sprints, assemble OpenSpec task briefs, start/submit/cancel runs, view timesheet/token reports, and export/import `chakra-bundle/1` or trigger opt-in Chakra sync.

#### Scenario: Loading, empty, and error states
- **WHEN** a workforce query is loading, empty, or returns an error from the backend
- **THEN** the UI renders explicit loading, empty, or alert feedback without crashing
