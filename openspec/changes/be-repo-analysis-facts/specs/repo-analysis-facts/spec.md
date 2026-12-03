## Purpose

Serve one flat, evidence-backed fact row per project so a client can analyse a whole workspace from the same data.

## ADDED Requirements

### Requirement: One fact row per project

The system SHALL provide `analysis.repos` returning one row per project with its identity and state, activity mark, origin, file counts, languages and technologies, markers and Git times, as listed in the interface contract. A project with several active checkouts SHALL take its facts from the first active checkout by path, and its row SHALL state the number of active checkouts.

#### Scenario: A complete project

- **GIVEN** an indexed project with a complete observation
- **WHEN** `analysis.repos` is called
- **THEN** its row carries counts, languages, technologies, markers and git times from that observation

#### Scenario: A project with no active checkout

- **GIVEN** a project whose checkouts are all missing
- **THEN** its row has state `missing`, no counts, and every marker unknown

### Requirement: Practices are present, absent or unknown

Each marker in a row SHALL be `true` when detected, `false` only when the current observation is complete and was assessed for markers, and `null` otherwise. Counts SHALL carry `complete`, `partial`, `failed` or `unknown`.

#### Scenario: Absent after a complete assessment

- **GIVEN** a complete, assessed observation with no tests marker
- **THEN** `tests` is `false`

#### Scenario: Partial observation

- **GIVEN** a partial observation with no OpenSpec marker found
- **THEN** `openspec_directory` is `null`, not `false`

### Requirement: Organization and name come from the remote identity

The system SHALL derive organization and repository name from the credential-free remote identity (`host/path`): the name is the last path segment and the organization all segments before it. A project with no remote has neither.

#### Scenario: Hosted repository

- **GIVEN** the identity `github.com/acme/billing`
- **THEN** provider is `github`, host `github.com`, organization `acme`, name `billing`

#### Scenario: Nested group

- **GIVEN** the identity `gitlab.example.com/team/sub/app`
- **THEN** organization is `team/sub` and name `app`

#### Scenario: Local only

- **GIVEN** a project with no remote
- **THEN** provider is `none` and organization and name are null

### Requirement: Filtered and paged

The system SHALL accept the `project.search` filters (`query`, `state`, `provider`, `identity_status`, `language`, `language_status`, `documentation_only`, `has_code`, `has_documentation`, `marker`, `marker_state`, `technology`, `workspace`, `activity`) with identical meaning, plus `limit` (1 to 500, default 200) and `cursor`, ordered by name then project id.

#### Scenario: Same filter, same projects

- **WHEN** `analysis.repos` and `project.search` receive the same filters
- **THEN** both return the same set of projects

#### Scenario: Paging

- **GIVEN** more projects than `limit`
- **THEN** a cursor is returned and following it returns the rest without repeats

#### Scenario: Invalid input

- **WHEN** a filter value, `limit` or `cursor` is invalid, or an unknown field is sent
- **THEN** the call fails with `INVALID_INPUT` (or `INVALID_CURSOR`)

### Requirement: Read-only and local

`analysis.repos` SHALL read only the index and SHALL NOT return checkout paths. Facts are machine-local and are not synchronized.

#### Scenario: No paths

- **WHEN** `analysis.repos` returns
- **THEN** no row contains a checkout or workspace file path other than the configured workspace root
