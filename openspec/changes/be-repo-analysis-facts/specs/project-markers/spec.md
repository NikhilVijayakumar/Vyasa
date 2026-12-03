## MODIFIED Requirements

### Requirement: Markers come from names and directories

The system SHALL detect the markers `readme`, `docs`, `agent_instructions`, `openspec_directory`, `openspec_config`, `openspec_specs`, `openspec_changes`, `tests`, and `knowledge` from file and directory names against versioned rules, and SHALL NOT open any file.

#### Scenario: README at the root

- **GIVEN** a checkout with `README.md` at its root
- **WHEN** it is scanned
- **THEN** `readme` is detected with the path `README.md`

#### Scenario: README name case

- **GIVEN** a root file named `readme.RST`
- **WHEN** it is scanned
- **THEN** `readme` is detected

#### Scenario: Documentation directory

- **GIVEN** a root directory named `docs`
- **WHEN** it is scanned
- **THEN** `docs` is detected with the path `docs`

#### Scenario: Content is not read

- **GIVEN** a file named `notes.txt` whose content is a README
- **WHEN** it is scanned
- **THEN** `readme` is not detected and no file is opened

#### Scenario: Knowledge bundle

- **GIVEN** a root directory `knowledge` containing the file `profile.json`
- **WHEN** it is scanned
- **THEN** `knowledge` is detected with the path `knowledge/profile.json`

#### Scenario: A knowledge folder without a profile

- **GIVEN** a root directory `knowledge` with no `profile.json`
- **WHEN** it is scanned
- **THEN** `knowledge` is not detected

#### Scenario: Knowledge below the root

- **GIVEN** `knowledge/profile.json` only inside `packages/app`
- **WHEN** it is scanned
- **THEN** `knowledge` is not detected
