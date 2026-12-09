## Purpose

Provide a deterministic, versioned JSON exchange bundle (`chakra-bundle/1`) between Vyasa's local workforce and Chakra (`Samanvaya`, `Yojana`, `Kaala`) with quarantine reporting on import.

## ADDED Requirements

### Requirement: Export scope as Chakra bundle
The system SHALL export a scope's definitions, employees, skills, projects, sprints, tasks, and submitted runs as a bounded `chakra-bundle/1` JSON payload without modifying any file or index row and without leaking absolute paths or credentials.

#### Scenario: Export scope with runs and time logs
- **GIVEN** a scope with a workflow, employee, started project, sprint, and submitted run (`elapsed_ms: 3600000`, `model`, `tokens_in`, `tokens_out`)
- **WHEN** `workforce.bundle.export` is called
- **THEN** the bundle includes `divisions`, `stages`, `role_templates`, `task_templates`, `workflows`, `virtual_employees`, `projects`, `sprints`, `tasks`, and `worklog` with `duration_s: 3600.0` and `hours: 1.0`

### Requirement: Import Chakra bundle with quarantine reporting
The system SHALL validate an imported `chakra-bundle/1` payload as untrusted data, refuse unsupported schema versions, import valid definitions and employees additively, and report any conflicting or invalid entries in `quarantine[]` without overwriting existing records.

#### Scenario: Import isolates conflicts in quarantine
- **GIVEN** a bundle containing one new workflow and one role whose id already exists in the destination
- **WHEN** `workforce.bundle.import` is called
- **THEN** the new valid definitions are imported
- **AND** the conflicting role is reported in `quarantine[]` with reason `already_exists`
