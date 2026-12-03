## ADDED Requirements

### Requirement: Components of a repository

Each fact row SHALL list the component folders of its repository: every folder holding a read manifest, with the ecosystems found there, the checkout root being `.`. A repository with no manifest has no components. A monorepo SHALL remain one row.

#### Scenario: Monorepo row

- **GIVEN** a repository with `UI/package.json` and `CLI/pyproject.toml`
- **THEN** its single row lists the components `CLI` (python) and `UI` (javascript)

#### Scenario: Root manifest

- **GIVEN** a repository with a root `pyproject.toml`
- **THEN** its components include `.` (python)

#### Scenario: Older index

- **GIVEN** an index scanned before this change
- **THEN** components come from the root manifests only
