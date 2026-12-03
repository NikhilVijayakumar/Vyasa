## ADDED Requirements

### Requirement: One command builds the CLI product folder

The system SHALL provide `scripts/build.py` that builds the backend into `<root>/Vyasa/Vyasa-CLI/` containing `app/`, `runtime/`, `config/`, `data/` and a launcher, where `<root>` is `--target`, then `VYASA_BUILD_PATH` (or `VYASA_DEV_PATH` with `--dev`), then the repository `.env`.

#### Scenario: Layout

- **GIVEN** a target root
- **WHEN** `python scripts/build.py --only cli` finishes
- **THEN** `Vyasa-CLI/vyasa-cli.cmd`, `app/vyasa/`, `runtime/`, `config/` and `data/` exist

#### Scenario: No target

- **GIVEN** no target source is set
- **WHEN** the build starts
- **THEN** it exits non-zero naming `VYASA_BUILD_PATH` and builds nothing

### Requirement: The runtime installs the framework from the package index

The system SHALL create `runtime/` as its own Python environment and install `nikhi-adhara-sutra` at the version range the project declares.

#### Scenario: Framework present

- **GIVEN** a finished build
- **WHEN** `runtime/` is asked for the installed `nikhi-adhara-sutra` version
- **THEN** it satisfies the declared range

### Requirement: A rebuild preserves user data and configuration

The system SHALL replace only `app/` (and refresh `runtime/` dependencies) on a rebuild and SHALL NOT modify `config/` or `data/`, creating `config/.env` and `data/config.toml` from the examples only when absent.

#### Scenario: Rebuild

- **GIVEN** an existing build with an edited `config/.env` and an index in `data/`
- **WHEN** the build runs again
- **THEN** both are unchanged

### Requirement: The launcher serves the protocol

The system SHALL provide a launcher that sets `PYTHONPATH` to `app/` and runs `python -m vyasa` with its arguments, so that `vyasa-cli version` and `vyasa-cli serve --persistent` work from any directory.

#### Scenario: Version

- **GIVEN** a finished build
- **WHEN** `vyasa-cli version` runs from another directory
- **THEN** it prints the backend version and exits 0

### Requirement: Dev builds are separate from release builds

The system SHALL accept `--dev` to build under `VYASA_DEV_PATH` without packaging an installer or zip; the UI, when requested, is built in place and started by a generated `run-ui.cmd`.

#### Scenario: Dev build

- **GIVEN** `VYASA_DEV_PATH` set and `--dev`
- **WHEN** the build runs
- **THEN** nothing is written under `VYASA_BUILD_PATH`
