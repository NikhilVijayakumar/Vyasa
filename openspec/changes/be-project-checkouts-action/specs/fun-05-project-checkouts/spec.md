## ADDED Requirements

### Requirement: The checkouts of a project are available to the desktop application

The system SHALL provide a read-only action `project.checkouts` taking a `project_id` and returning, for each checkout of that project, its `checkout_id`, its `state` and its local `path`, ordered by `checkout_id`, reading the index only.

#### Scenario: Checkouts of a project

- **GIVEN** an indexed project with two checkouts, one active and one missing
- **WHEN** `project.checkouts` is called with its identifier
- **THEN** both are returned with id, state and path

#### Scenario: Unknown project

- **GIVEN** an identifier no project has
- **WHEN** the action is called
- **THEN** it fails with `PROJECT_NOT_FOUND`

#### Scenario: Invalid identifier

- **GIVEN** an empty identifier
- **WHEN** the action is called
- **THEN** it fails with `INVALID_INPUT`

### Requirement: Only this action returns checkout paths

The system SHALL NOT include a checkout path in the result of any other action, in an event, or in profile context or report text.

#### Scenario: Other actions stay path-free

- **GIVEN** an indexed project
- **WHEN** `project.get`, `project.search`, `project.context`, `project.report`, `project.dependencies` and `project.related` are called
- **THEN** no result contains the checkout path

#### Scenario: Read-only

- **GIVEN** an index
- **WHEN** `project.checkouts` is called
- **THEN** the index file is unchanged
