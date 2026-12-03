## ADDED Requirements

### Requirement: Start an agent in a project folder
The application SHALL let the user select an indexed project, choose one of a fixed list of coding agents and a mode, and start a terminal session running that agent with the working folder set to one of the project's active checkout folders.

#### Scenario: Start in the project folder
- **GIVEN** an indexed project with one active checkout
- **WHEN** the user chooses an agent and a mode for that project
- **THEN** a terminal tab opens whose agent runs in that checkout's folder

#### Scenario: Several checkouts
- **GIVEN** a project with more than one active checkout
- **WHEN** the user starts an agent
- **THEN** the user chooses which checkout folder before the session starts

#### Scenario: No usable folder
- **GIVEN** a project with no active checkout whose folder exists
- **WHEN** the user tries to start an agent
- **THEN** the application says there is no folder to work in and starts nothing

### Requirement: Conversation modes follow what each agent supports
The application SHALL offer, for each agent, only the modes it supports: a new conversation; continuing the latest conversation in the folder; resuming a conversation the user picks in the agent's own picker.

#### Scenario: Agent with resume
- **GIVEN** an agent that can continue and resume
- **WHEN** the user opens its start options
- **THEN** new, continue and resume are offered and each starts the agent with the matching arguments

#### Scenario: Agent without resume
- **GIVEN** an agent whose resume command is not known
- **WHEN** the user opens its start options
- **THEN** only a new conversation is offered

### Requirement: Only fixed agents can be started
The main process SHALL start only agents from its own fixed list, found on the user's PATH, and SHALL take only an agent id, a mode, a project identifier and a checkout identifier from the renderer; it SHALL NOT accept a program, an argument or a folder path from it.

#### Scenario: Unknown agent or mode
- **WHEN** the renderer asks for an agent or a mode that is not in the list
- **THEN** the request is rejected and nothing starts

#### Scenario: Folder not from the renderer
- **WHEN** the renderer sends a folder path
- **THEN** it is ignored: the folder is the checkout the backend reports for that project

#### Scenario: Agent not installed
- **GIVEN** an agent that is not on PATH
- **THEN** it is shown as not installed with how to fix it, and cannot be started

### Requirement: Sessions are tabs that outlive navigation
The application SHALL keep each session running as a tab while the user moves between screens, show the same tab again when the same agent, mode and folder are requested, report when a session ends with its exit code, and end the process and its children when the user closes the tab.

#### Scenario: Navigate away
- **WHEN** the user opens another project while a session runs
- **THEN** the session keeps running and its tab stays available

#### Scenario: Same request again
- **GIVEN** a running session for an agent in a folder
- **WHEN** the user starts the same agent in the same folder in the same mode
- **THEN** the existing tab is shown and no second process starts

#### Scenario: Session ends
- **WHEN** the agent exits
- **THEN** the tab shows the exit code and stays readable until closed

### Requirement: Terminal input and size are bounded
The main process SHALL accept terminal input in bounded chunks and a bounded terminal size, and SHALL pass the user's own environment to the session without internal application variables.

#### Scenario: Oversized input
- **WHEN** the renderer sends more input at once than the limit
- **THEN** it is rejected and the session continues
