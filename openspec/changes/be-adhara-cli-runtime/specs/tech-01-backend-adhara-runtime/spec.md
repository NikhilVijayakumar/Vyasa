## ADDED Requirements

### Requirement: The backend is one AdharaSutra application

The system SHALL expose every backend operation as an action registered on a single `nikhi.adhara_sutra.Application` named `vyasa`, and SHALL NOT implement an operation in an adapter that is not also an action.

#### Scenario: Handshake

- **GIVEN** the backend started in persistent mode
- **WHEN** the first request `system.hello` is sent
- **THEN** the response names the application `vyasa`, its version, the framework version and protocol version `1.0`

#### Scenario: Action inventory

- **GIVEN** a running backend
- **WHEN** `system.help` is sent
- **THEN** every action listed in the API contract appears with a description

### Requirement: The human CLI dispatches to the same actions

The system SHALL keep the commands `scan`, `workspace`, `project` and `query` and SHALL implement each by invoking the matching action, so that the CLI and the protocol return equal data.

#### Scenario: Query parity

- **GIVEN** an index with indexed projects
- **WHEN** `vyasa query search` and the action `project.search` with the same input are run
- **THEN** both return the same `data`

#### Scenario: Failure exit

- **GIVEN** an action that fails with `PROJECT_NOT_FOUND`
- **WHEN** it is run from the human CLI
- **THEN** the process exits non-zero and prints the structured error on standard output as before

### Requirement: A scan is a managed job with progress events

The system SHALL run a scan as an application job that emits `scan.progress` events after each workspace root and SHALL support cancellation with `system.cancel`.

#### Scenario: Progress

- **GIVEN** a configured workspace with several roots
- **WHEN** `scan.run` is submitted
- **THEN** progress events correlated by `job_id` are emitted before the terminal job result

#### Scenario: Cancel

- **GIVEN** a running scan job
- **WHEN** `system.cancel` is sent with its `job_id`
- **THEN** the root in progress finishes, the job stops, the index keeps every committed root, and a `scan.partial` event reports how many roots were done without implying absence of the others

### Requirement: Existing result shapes and errors are preserved

The system SHALL return the existing `schema_version` and `data` shapes and the existing error codes (`INVALID_INPUT`, `PROJECT_NOT_FOUND`, `INDEX_UNAVAILABLE`) as protocol error `code` values.

#### Scenario: Unknown project

- **GIVEN** an unknown project id
- **WHEN** `project.get` is called
- **THEN** the protocol error has `code` `PROJECT_NOT_FOUND`

### Requirement: Logging does not corrupt the protocol

The system SHALL write protocol messages only to standard output and structured diagnostics only to standard error, and SHALL redact credentials and local paths per `knowledge/practices/logging-and-redaction.md`.

#### Scenario: Diagnostics

- **GIVEN** a scan that logs a warning containing a path
- **WHEN** the warning is emitted
- **THEN** it appears on standard error redacted and only protocol envelopes appear on standard output
