## Purpose

Recognise the stack of a repository (framework or engine, else main language) from what it declares or from the names of its project files.

## ADDED Requirements

### Requirement: Technologies are recognised by project files

The system SHALL recognise catalogue technologies declared by project file names, matching an exact root file name, a root `*.ext` pattern, or one fixed relative path, from the walk's names only and without opening the file. A technology found this way SHALL be reported with the matched path and the detection source `file`.

#### Scenario: Godot project

- **GIVEN** a checkout with `project.godot` at its root
- **WHEN** it is scanned
- **THEN** `godot` is detected, by file, with the path `project.godot`

#### Scenario: Unreal project

- **GIVEN** a root file `Tantra.uproject`
- **THEN** `unreal` is detected by file with that path

#### Scenario: Unity project

- **GIVEN** `ProjectSettings/ProjectVersion.txt` at the root
- **THEN** `unity` is detected by file

#### Scenario: Not at the root

- **GIVEN** `project.godot` only inside a subfolder
- **THEN** `godot` is not detected

#### Scenario: Content is not read

- **GIVEN** a file named `notes.txt` that contains the text "project.godot"
- **THEN** no technology is detected from it

### Requirement: Dependency entries cover desktop, mobile, game and test stacks

The catalogue SHALL include, recognised by dependency, Electron, Tauri, PySide, Qt for Python, React Native, Flutter, Streamlit, Gradio, Playwright, Cypress, Selenium, Bevy and pygame, each with a category and an ecosystem, in addition to the existing entries.

#### Scenario: Electron

- **GIVEN** a `package.json` that lists `electron`
- **THEN** `electron` is detected by dependency

#### Scenario: Rust game engine

- **GIVEN** a `Cargo.toml` that lists `bevy`
- **THEN** `bevy` is detected

### Requirement: Stack and tools are distinguished

Each technology SHALL belong to a category, and each category SHALL be marked as stack (framework or engine) or as a library or tool. `technology.list` SHALL return that flag for every entry.

#### Scenario: Flag

- **WHEN** `technology.list` is called
- **THEN** `fastapi`, `react`, `electron`, `godot` and `unreal` are stack, and `pydantic`, `pytest`, `vite` and `playwright` are not

### Requirement: Languages include GDScript

The system SHALL count `.gd` files as GDScript.

#### Scenario: GDScript

- **GIVEN** a checkout with `player.gd`
- **THEN** its languages include GDScript

### Requirement: Main language

The facts of a project SHALL carry `primary_language`: the language with the most detected files in its current observation, ties broken by name, and null when no language was detected or the project has no active checkout.

#### Scenario: Most files

- **GIVEN** 30 Python files and 5 TypeScript files
- **THEN** `primary_language` is `Python`

#### Scenario: None detected

- **GIVEN** a checkout with no recognised source files
- **THEN** `primary_language` is null
