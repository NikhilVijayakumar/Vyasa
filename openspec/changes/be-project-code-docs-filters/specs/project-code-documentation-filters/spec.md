## ADDED Requirements

### Requirement: Filter projects by whether they have source code

The system SHALL accept `has_code` on `project.search`: true matches a project with an active checkout whose latest complete observation counted at least one code file; false matches one whose count is complete with no code file. A checkout with a partial, failed or missing count SHALL match neither value.

#### Scenario: A folder with no code

- **GIVEN** an indexed repository whose complete count has zero code files
- **WHEN** `project.search` is called with `has_code` false
- **THEN** the project is returned

#### Scenario: A repository with code

- **GIVEN** a repository whose complete count has code files
- **WHEN** `project.search` is called with `has_code` true
- **THEN** the project is returned and a repository with no code file is not

#### Scenario: Unknown counts

- **GIVEN** a repository whose count is partial, failed or absent, or whose only checkout is missing
- **WHEN** `project.search` is called with `has_code` true or false
- **THEN** the project is not returned

### Requirement: Filter projects by whether they have documentation

The system SHALL accept `has_documentation` on `project.search` with the same rules over the documentation file count.

#### Scenario: Code without documentation

- **GIVEN** a repository with code files and zero documentation files in a complete count
- **WHEN** `project.search` is called with `has_code` true and `has_documentation` false
- **THEN** the project is returned

### Requirement: The filters are validated

The system SHALL reject a `has_code` or `has_documentation` value that is not a boolean with `INVALID_INPUT`.

#### Scenario: Not a boolean

- **WHEN** `project.search` is called with `has_code` "yes"
- **THEN** it fails with `INVALID_INPUT`
