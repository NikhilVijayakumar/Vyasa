## ADDED Requirements

### Requirement: The user registers programs once
The application SHALL let the user add, edit and remove entries (name, working folder, executable file, optional arguments; the folder and the file can be chosen with dialogs), store them in the application's settings on that machine, and ship none of its own.

#### Scenario: Add a program
- **WHEN** the user adds a program by choosing a file and giving a name
- **THEN** it appears in the list and is kept after the application restarts

#### Scenario: Several applications as cards
- **GIVEN** registered applications
- **THEN** the Apps screen shows each as a card with its name, folder, status and Start, Stop, Restart, Edit and Remove

#### Scenario: Folder or file does not exist
- **WHEN** the user saves an entry whose folder or executable does not exist
- **THEN** the entry is refused and says which one is missing

#### Scenario: Missing program file
- **GIVEN** a registered program whose file no longer exists
- **THEN** the entry is marked missing and cannot be started

### Requirement: Start, stop and restart with a visible status
The application SHALL start a registered program, with its working folder set to the entry's folder, in a new tab of the docked terminal showing its output, show whether it is running, stopped or exited with a code, stop it together with the processes it started, and restart it.

#### Scenario: Start
- **WHEN** the user starts a registered program
- **THEN** its output appears in a tab and its status is running

#### Scenario: Stop
- **GIVEN** a running program that started child processes
- **WHEN** the user stops it
- **THEN** the program and its children end and the status is stopped

#### Scenario: Start while running
- **GIVEN** a running program
- **WHEN** the user starts it again
- **THEN** the running tab is shown and no second process starts

### Requirement: Only registered programs are started
The main process SHALL start a program only by the identifier of a registered entry and SHALL NOT accept a program, an argument or a folder from the renderer.

#### Scenario: Unregistered identifier
- **WHEN** the renderer asks to start an identifier that is not registered
- **THEN** the request is rejected and nothing starts

### Requirement: Quitting with programs running
The application SHALL tell the user when managed programs are running at quit and let them stop the programs or cancel the quit.

#### Scenario: Quit with a running program
- **GIVEN** a running managed program
- **WHEN** the user quits the application
- **THEN** the user is asked whether to stop the running programs, and cancelling keeps the application open
