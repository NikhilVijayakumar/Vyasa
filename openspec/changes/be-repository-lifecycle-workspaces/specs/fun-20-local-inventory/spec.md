## ADDED Requirements

### Requirement: People can manage local activity
The system SHALL allow a person to set an indexed project's local activity to active or inactive, independently of scan state and profile lifecycle. Projects without a designation SHALL be reported as unknown. Scans SHALL preserve the designation. See `knowledge/concepts/local-repository-activity.md`.

#### Scenario: Mark and rescan a project
- **GIVEN** an indexed project without a designation
- **WHEN** the person marks it inactive and scans it again
- **THEN** it remains inactive and its observed scan state is reported separately

#### Scenario: Reject invalid changes
- **GIVEN** an unknown project identifier or unsupported designation
- **WHEN** a designation is submitted
- **THEN** the system reports an error and preserves existing data

### Requirement: People can register workspace roots
The system SHALL allow an accessible absolute directory to be registered while preserving existing configuration. It SHALL reject duplicate or overlapping roots and invalid configuration without changing the existing file. Workspace roots remain machine-local as described in `knowledge/concepts/workspace-names.md`.

#### Scenario: Register a root
- **GIVEN** a valid configuration and a new accessible non-overlapping root
- **WHEN** the person registers the root
- **THEN** subsequent workspace queries include it and the existing settings remain intact

### Requirement: Inventory filters combine
The system SHALL return matching projects when workspace, technology, and local activity filters are combined, applying filters before pagination. It SHALL report unknown activity separately from active and inactive.

#### Scenario: Combined filters
- **GIVEN** indexed projects in different workspaces with different technologies and activity designations
- **WHEN** the person filters by a workspace, technology and activity
- **THEN** only projects matching all three are returned across all pages

### Requirement: Inventory can be ordered by workspace and technology
The desktop inventory SHALL support ordering by workspace, technology, or workspace then technology. Ordering SHALL apply before pagination and use project name and ID as deterministic tie breakers. For projects associated with multiple roots or technologies, the lexically first matching indexed value is used; absent values sort after present values. Workspace paths remain confined to the local CLI and desktop.

#### Scenario: Ordering persists across pages
- **GIVEN** projects from several workspaces and technologies
- **WHEN** the person selects workspace then technology order and loads successive pages
- **THEN** the combined results are ordered consistently without duplicates or omissions
