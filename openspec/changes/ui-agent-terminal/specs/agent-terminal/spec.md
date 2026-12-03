## ADDED Requirements

### Requirement: Start a coding agent in a project folder
The application SHALL let the user select an indexed project, choose one of a fixed list of coding agents, and open a terminal tab running that agent, started with no arguments, with the working folder set to one of the project's active checkout folders.

#### Scenario: Start in the project folder
- **GIVEN** an indexed project with one active checkout
- **WHEN** the user chooses an agent for that project
- **THEN** a terminal tab opens whose agent runs in that checkout's folder with no arguments

#### Scenario: Several checkouts
- **GIVEN** a project with more than one active checkout
- **WHEN** the user starts an agent
- **THEN** the user chooses which checkout folder before the session starts

#### Scenario: No usable folder
- **GIVEN** a project with no active checkout whose folder exists
- **WHEN** the user tries to start an agent
- **THEN** the application says there is no folder to work in and starts nothing

### Requirement: The user drives the agent
The application SHALL pass everything the user types in a session to the agent unchanged and SHALL NOT add a conversation mode, resume option or command of its own; continuing or resuming a conversation is done with the agent's own commands inside the session.

#### Scenario: Agent commands
- **GIVEN** a running agent session
- **WHEN** the user types one of the agent's own commands
- **THEN** the agent receives it exactly as typed

### Requirement: Only fixed agents can be started
The main process SHALL start only agents from its own fixed list, found on the user's PATH, and SHALL take only an agent id, a project identifier and a checkout identifier from the renderer; it SHALL NOT accept a program, an argument or a folder path from it.

#### Scenario: Unknown agent
- **WHEN** the renderer asks for an agent that is not in the list
- **THEN** the request is rejected and nothing starts

#### Scenario: Folder not from the renderer
- **WHEN** the renderer sends a folder path
- **THEN** it is ignored: the folder is the checkout the backend reports for that project

#### Scenario: Agent not installed
- **GIVEN** an agent that is not on PATH
- **THEN** it is shown as not installed with how to fix it, and cannot be started

### Requirement: Sessions are tabs that outlive navigation
The application SHALL open each start in its own tab, keep every session running while the user moves between screens, report when a session ends with its exit code, and end the process and its children when the user closes the tab.

#### Scenario: Navigate away
- **WHEN** the user opens another project while a session runs
- **THEN** the session keeps running and its tab stays available

#### Scenario: Two sessions
- **GIVEN** a running session of an agent in a folder
- **WHEN** the user starts the same agent in the same folder again
- **THEN** a second tab opens with its own session

#### Scenario: Session ends
- **WHEN** the agent exits
- **THEN** the tab shows the exit code and stays readable until closed

### Requirement: Terminal input and size are bounded
The main process SHALL accept terminal input in bounded chunks and a bounded terminal size, and SHALL pass the user's own environment to the session without internal application variables.

#### Scenario: Oversized input
- **WHEN** the renderer sends more input at once than the limit
- **THEN** it is rejected and the session continues
