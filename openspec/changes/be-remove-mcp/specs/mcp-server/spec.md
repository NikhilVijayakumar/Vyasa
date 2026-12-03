## REMOVED Requirements

### Requirement: The server speaks stdio and lists its tools
**Reason**: Vyasa no longer ships an MCP server; the backend is an AdharaSutra application.
**Migration**: Use the actions listed in `be-adhara-cli-runtime`; `system.help` lists them.

### Requirement: Tools return structured, read-only results
**Reason**: The MCP tool envelope is retired.
**Migration**: Actions return the same `schema_version` and `data` envelope through the protocol.

### Requirement: Failures are structured results
**Reason**: MCP result errors are retired.
**Migration**: Protocol errors carry the same Vyasa codes.

### Requirement: No paths cross the boundary
**Reason**: Restated for the CLI protocol in `tech-01-backend-adhara-runtime` (logging) and desktop-query.
**Migration**: None.

### Requirement: The tool contract is pinned
**Reason**: There is no tool snapshot.
**Migration**: The action inventory in the API contract is checked by `system.help` tests.

### Requirement: The SDK is an optional extra
**Reason**: The MCP SDK is removed.
**Migration**: The framework dependency is declared in `be-adhara-cli-runtime`.

## MODIFIED Requirements

### Requirement: The profile guide needs no index

The system SHALL serve the action `profile.guide` with no input, with no index present, without opening any file, and in the shared envelope with `meta.generated_at`.

#### Scenario: No index

- **GIVEN** no index file
- **WHEN** `profile.guide` is called
- **THEN** it returns the guide and creates no file

#### Scenario: Read-only and path-free

- **GIVEN** the action inventory
- **WHEN** `profile.guide` is inspected
- **THEN** it is a read action and accepts no payload fields

#### Scenario: Same guide as the domain

- **GIVEN** the action result
- **WHEN** it is compared with `profile_guide()`
- **THEN** `data` is equal

### Requirement: The report template needs no index

The system SHALL provide an action `report.template` that takes no input, reads no repository file, reads the index only to learn the applied limits when one exists, and returns the template in the shared envelope.

#### Scenario: No index

- **GIVEN** no index exists
- **WHEN** `report.template` is called
- **THEN** it returns the template with the default limits, source `default`, and not `INDEX_UNAVAILABLE`

#### Scenario: Limits from the latest scan

- **GIVEN** an index whose latest report observation applied a 512 KiB file limit
- **WHEN** `report.template` is called
- **THEN** the template shows 512 KiB with source `index`

### Requirement: The stored report is served as declared data

The system SHALL provide an action `project.report` taking a `project_id` and an optional `section`, reading the index only, and returning for each checkout the status, the content hash, the scan time, and the requested sections as text marked `declared` with a warning that the text is untrusted, and no local path.

#### Scenario: Whole report

- **GIVEN** a stored report
- **WHEN** `project.report` is called with a project id
- **THEN** it returns every stored section with status, hash, scan time, and `declared`

#### Scenario: One section

- **GIVEN** a stored report
- **WHEN** it is called with a known section
- **THEN** only that section's text is returned

#### Scenario: No report

- **GIVEN** a project whose checkouts have no report
- **WHEN** it is called
- **THEN** it returns status `not_present` for each checkout and no text

#### Scenario: Unknown section

- **GIVEN** a stored report
- **WHEN** it is called with a name that is not a template section
- **THEN** it fails with `INVALID_INPUT` and returns no text

#### Scenario: Unknown project

- **GIVEN** an unknown project id
- **WHEN** it is called
- **THEN** it fails with `PROJECT_NOT_FOUND`

### Requirement: Project details show the report status only

The system SHALL include in `project.get` a `report` object per checkout with its status, section names and sizes, and dropped headings, and SHALL NOT include any section text.

#### Scenario: Status without text

- **GIVEN** a stored report
- **WHEN** `project.get` is called
- **THEN** `report` lists section names and sizes and contains no section text
