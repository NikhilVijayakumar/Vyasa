## REMOVED Requirements

### Requirement: The MCP tool serves the stored observation
**Reason**: The MCP tool is removed; the same behavior is the action `project.context`.
**Migration**: See the added requirement below.

## ADDED Requirements

### Requirement: The action serves the stored observation

The system SHALL provide a read-only action `project.context` that takes a project identifier, serves the bundle from the stored observation with source `index` and the observation time, and reports an unknown project as `PROJECT_NOT_FOUND`.

#### Scenario: Stored context

- **GIVEN** an indexed project
- **WHEN** a client calls the action with its identifier
- **THEN** the bundle's source is `index` and each checkout carries its observed time

#### Scenario: Unknown project

- **GIVEN** an identifier that no project has
- **WHEN** a client calls the action
- **THEN** the call fails with `PROJECT_NOT_FOUND`

#### Scenario: Action is read-only

- **GIVEN** an index
- **WHEN** the action is called
- **THEN** the index file is unchanged
