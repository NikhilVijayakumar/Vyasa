## ADDED Requirements

### Requirement: UI libraries come from the npm registry
The application SHALL depend on `@nikhilvijayakumar/prati` and `@nikhilvijayakumar/astra` as published npm packages with version ranges, and SHALL NOT reference them through Git URLs or local paths.

#### Scenario: Clean install
- **GIVEN** a machine with registry access and no access to the source repositories
- **WHEN** `npm install` runs in `UI/`
- **THEN** it succeeds and the application builds

### Requirement: The shell reports the backend state
The window SHALL show whether the Vyasa backend is configured, connected or unavailable, replacing the static "not configured" indication once an integration exists.

#### Scenario: Connected
- **GIVEN** a working launcher
- **WHEN** the application starts
- **THEN** the window shows the backend version from `backend.version`
