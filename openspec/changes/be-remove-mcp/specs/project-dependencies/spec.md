## MODIFIED Requirements

### Requirement: The tool lists direct dependencies with their evidence

The system SHALL provide the action `project.dependencies` taking `project_id` that returns, for the project's active checkouts' latest observation, every stored direct dependency with its name, ecosystem, constraint (or null), scope, and the manifest file name that declared it. Results SHALL be ordered by ecosystem, name, scope, and manifest. An unknown or malformed `project_id` SHALL be a structured error. The action SHALL read only the index and SHALL NOT return a local path.

#### Scenario: Dependencies with scope and source

- **GIVEN** a project whose `pyproject.toml` declares a runtime and a dev dependency
- **WHEN** a client asks for its dependencies
- **THEN** both are returned with ecosystem python, their constraints, their scopes, and source pyproject.toml

#### Scenario: Same name in two scopes

- **GIVEN** a package declared as runtime and as dev
- **WHEN** dependencies are requested
- **THEN** two entries are returned, one per scope

#### Scenario: Unknown project

- **GIVEN** an identifier no project has
- **WHEN** the action is called
- **THEN** it returns PROJECT_NOT_FOUND

#### Scenario: Invalid identifier

- **GIVEN** an empty or non-text identifier
- **WHEN** the action is called
- **THEN** it returns INVALID_INPUT

#### Scenario: No local path

- **GIVEN** any project
- **WHEN** the action answers
- **THEN** no value contains a workspace root or an absolute path

## REMOVED Requirements

### Requirement: The tool is read-only and bounded
**Reason**: The MCP tool and its snapshot are removed.
**Migration**: See the added requirement below.

## ADDED Requirements

### Requirement: The action is read-only and bounded

The system SHALL treat `project.dependencies` as a read action, SHALL take no path, and SHALL NOT scan, write, or read repository files. It SHALL accept only a single `project_id` input.

#### Scenario: Read-only

- **GIVEN** an index
- **WHEN** the action is called
- **THEN** the index file is unchanged

#### Scenario: Input is one project id

- **GIVEN** a request with a field other than `project_id`
- **WHEN** the action is called
- **THEN** it is rejected as invalid input
