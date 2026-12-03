## MODIFIED Requirements

### Requirement: Manifests are read under strict rules

The system SHALL read a supported manifest only if it is a regular file, not a link and not below a linked folder, either at the checkout root or in a component folder, SHALL read at most 1 MiB of it, SHALL decode it as strict UTF-8, and SHALL NOT execute, import, or evaluate anything from the repository.

#### Scenario: Regular root file

- **GIVEN** a `package.json` at the checkout root
- **WHEN** the checkout is scanned
- **THEN** the file is read and parsed

#### Scenario: Symbolic link

- **GIVEN** a `package.json` that is a symbolic link to a file inside or outside the checkout
- **WHEN** the checkout is scanned
- **THEN** its status is `unreadable` with reason `link` and its target is not read

#### Scenario: Oversized file

- **GIVEN** a `package.json` larger than 1 MiB
- **WHEN** the checkout is scanned
- **THEN** its status is `too_large` and it is not parsed

#### Scenario: Not UTF-8

- **GIVEN** a `Cargo.toml` containing bytes that are not valid UTF-8
- **WHEN** the checkout is scanned
- **THEN** its status is `malformed` with reason `encoding`

#### Scenario: Setup script is never read

- **GIVEN** a checkout with `setup.py` containing code
- **WHEN** the checkout is scanned
- **THEN** `setup.py` is not opened and nothing from it is executed

## REMOVED Requirements

### Requirement: Nested manifests are counted, not parsed

**Reason**: A repository with several components (an Electron front end and a Python back end in one Git folder) showed no technology, because only root manifests were read. Component manifests are now read for technology detection.

**Migration**: Replaced by "Component manifests feed technology detection"; manifests beyond its limits are still counted per ecosystem and not parsed.

## ADDED Requirements

### Requirement: Component manifests feed technology detection

The system SHALL read supported manifests of component folders, nearest the root first, within a fixed depth, folder and count limit (see the design), and SHALL use them only to detect technologies. Their dependencies SHALL NOT be stored as the repository's dependencies, their names SHALL NOT be declared names, and a technology found this way SHALL name the component manifest as its source. Supported manifests beyond the limits SHALL be counted per ecosystem and not parsed.

#### Scenario: Monorepo

- **GIVEN** a Git folder with `UI/package.json` listing `electron` and `CLI/pyproject.toml` listing `fastapi`, and no manifest at the root
- **WHEN** the checkout is scanned
- **THEN** it is one repository whose technologies include `electron` and `fastapi`, with sources `UI/package.json` and `CLI/pyproject.toml`

#### Scenario: Dependencies stay the repository's own

- **GIVEN** the same monorepo
- **THEN** the repository's stored dependencies and declared names come only from root manifests

#### Scenario: Test and vendor folders are not components

- **GIVEN** `tests/fixtures/app/package.json` or `vendor/x/package.json` listing `react`
- **THEN** `react` is not detected and the manifests are counted as nested, not parsed

#### Scenario: Test fixtures are not components

- **GIVEN** `tests/fixtures/app/package.json` listing `react`
- **THEN** `react` is not detected and the manifest is counted as nested, not parsed

#### Scenario: Tooling folders are not components

- **GIVEN** `.claude/package.json`, `.agents/skills/x/pyproject.toml` and `skills/y/package.json`
- **THEN** none is read and all are counted as nested, not parsed

#### Scenario: Depth limit

- **GIVEN** a manifest four folders below the root (limit: three)
- **THEN** it is counted as nested and not parsed

#### Scenario: Count limit

- **GIVEN** 25 component manifests (limit: 20)
- **THEN** the 20 nearest the root are read and 5 are counted as nested, not parsed

#### Scenario: Unreadable component

- **GIVEN** a component `package.json` that is malformed
- **THEN** its status is recorded as `malformed` and the other components are still read
