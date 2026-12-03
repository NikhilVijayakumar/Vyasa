## MODIFIED Requirements

### Requirement: Markers come from names and directories

The system SHALL detect the markers `readme`, `docs`, `agent_instructions`, `openspec_directory`, `openspec_config`, `openspec_specs`, `openspec_changes`, `tests`, `knowledge`, `e2e_tests`, and `ui_mockups` from file and directory names against versioned rules, and SHALL NOT open any file.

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

#### Scenario: End-to-end test folder

- **GIVEN** a directory named `e2e` at any depth
- **WHEN** it is scanned
- **THEN** `e2e_tests` is detected with that path

#### Scenario: End-to-end test files and config

- **GIVEN** files `login.e2e.ts` and `playwright.config.ts`
- **WHEN** it is scanned
- **THEN** `e2e_tests` is detected with both paths

#### Scenario: Unit tests are not end-to-end tests

- **GIVEN** only `tests/test_app.py`
- **WHEN** it is scanned
- **THEN** `tests` is detected and `e2e_tests` is not

#### Scenario: UI mockups

- **GIVEN** a directory `docs/mockups` or a file `home.fig`
- **WHEN** it is scanned
- **THEN** `ui_mockups` is detected with that path

#### Scenario: Older rules cannot claim absence

- **GIVEN** an observation made under marker rules before `e2e_tests` and `ui_mockups` existed
- **THEN** those two markers are unknown for it, never absent
