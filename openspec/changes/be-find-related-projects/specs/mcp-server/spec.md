## ADDED Requirements

### Requirement: Declared relationships are returned with their provenance

The system SHALL return each relationship declared in the profile selected for one indexed project, resolved to the
indexed project it names. Each result SHALL carry its relationship type, status `confirmed`, rule
`declared_in_profile`, evidence reference, and the profile read time.

#### Scenario: A declared dependency resolves

- **GIVEN** project "billing" declares `related_projects = [{ identity = "github.com/acme/ledger", relation = "depends_on" }]`
- **AND** an indexed project has the alias `github.com/acme/ledger`
- **WHEN** `find_related_projects` is called for "billing"
- **THEN** the result contains that project once with type `depends_on`, status `confirmed`, and rule `declared_in_profile`
- **AND** its evidence names `profile.related_projects`

#### Scenario: Relationship types follow the declarations

- **GIVEN** schema 1 profiles declare `depends_on`, `used_by`, and `related`
- **AND** a schema 2 profile declares `project.relationships.related_project_ids`
- **WHEN** `find_related_projects` is called
- **THEN** `depends_on` and `used_by` are returned as declared
- **AND** `related` and every schema 2 label are returned as `related_project`

#### Scenario: A schema 2 label resolves by display name

- **GIVEN** project "billing" declares `project.relationships.related_project_ids = ["Ledger"]` in a schema 2 profile
- **AND** an indexed project is displayed as `Ledger`
- **WHEN** `find_related_projects` is called for "billing"
- **THEN** the result contains that project with type `related_project`

#### Scenario: A project cannot be related to itself

- **GIVEN** a profile declares a relationship whose target resolves to the queried project
- **WHEN** `find_related_projects` is called
- **THEN** that relationship is not returned

#### Scenario: A project with no profile

- **GIVEN** the project has no readable profile and no declared relationships
- **WHEN** `find_related_projects` is called
- **THEN** the result is a successful, empty relationship list

### Requirement: Unresolved declarations are reported, never fabricated

The system SHALL report every declared relationship that does not resolve to exactly one indexed project in a
separate `unresolved` list with its declared identity, relationship type, and reason. It SHALL NOT create a project
result from a declaration, and an ambiguous display name SHALL be reported unresolved rather than resolved
arbitrarily.

#### Scenario: The declared project is not indexed

- **GIVEN** a profile declares a relationship to `github.com/acme/absent`
- **AND** no indexed project or alias has that value
- **WHEN** `find_related_projects` is called
- **THEN** the connection to `github.com/acme/absent` appears in `unresolved` with reason `not_indexed`
- **AND** no relationship result is produced for it

#### Scenario: A display name matches several projects

- **GIVEN** a schema 2 label matches the display name of two indexed projects
- **WHEN** `find_related_projects` is called
- **THEN** the declaration is reported unresolved with reason `ambiguous`
- **AND** neither project is returned as a relationship for that label

### Requirement: Filters and pagination are deterministic

The system SHALL accept an optional `relationship_types` filter, a `limit` from 1 to 100 (default 10), and an
opaque `cursor`. It SHALL order results by case-insensitive display name, then project identifier, then
relationship type, and SHALL return `next_cursor` only when another page exists. The `unresolved` list SHALL NOT be
paginated and SHALL be ordered by identity, then relationship type.

#### Scenario: Filtering by type

- **GIVEN** a project declares `depends_on` and `related_project` relationships
- **WHEN** `find_related_projects` is called with `relationship_types = ["depends_on"]`
- **THEN** only `depends_on` relationships are returned

#### Scenario: The second page continues where the first stopped

- **GIVEN** a project has more resolved relationships than the requested `limit`
- **WHEN** the returned `next_cursor` is passed as `cursor`
- **THEN** the next page starts after the last returned relationship
- **AND** two relationships to the same project but of different types are both returned exactly once across pages

#### Scenario: No more results

- **GIVEN** a page returns every remaining relationship
- **WHEN** the result is produced
- **THEN** `has_more` is false and `next_cursor` is null

### Requirement: Failures are structured and the tool stays read-only

The system SHALL return structured domain errors without a protocol error: an unknown project identifier is
`PROJECT_NOT_FOUND`; an empty or non-string identifier, an unknown relationship type, a limit outside 1 to 100, and
a cursor this server did not issue are `INVALID_INPUT` or `INVALID_CURSOR` and name the allowed values. The tool
SHALL NOT scan, write, return a filesystem path, or execute repository content.

#### Scenario: Unknown relationship type

- **GIVEN** the server is running over an index
- **WHEN** `find_related_projects` is called with `relationship_types = ["sibling"]`
- **THEN** the result is an `INVALID_INPUT` error that lists `depends_on, used_by, related_project`

#### Scenario: Unknown project identifier

- **GIVEN** the server is running over an index
- **WHEN** `find_related_projects` is called with an identifier no project has
- **THEN** the result is a `PROJECT_NOT_FOUND` error

#### Scenario: The index is untouched

- **GIVEN** an existing index
- **WHEN** `find_related_projects` is called
- **THEN** the index bytes are unchanged
