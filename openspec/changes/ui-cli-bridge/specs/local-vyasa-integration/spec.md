## MODIFIED Requirements

### Requirement: Connect to the local Vyasa backend
The application SHALL start one Vyasa CLI process in persistent mode from the configured launcher, complete the `system.hello` handshake, and report when the launcher, protocol version or index is unavailable.

#### Scenario: Backend unavailable
- **WHEN** the configured launcher cannot be run, the handshake fails, or the protocol version is unsupported
- **THEN** the user sees an actionable unavailable state without fabricated project data

#### Scenario: Backend exits unexpectedly
- **WHEN** the CLI process exits while the application is open
- **THEN** the user sees that the backend stopped, and a retry control restarts it

## ADDED Requirements

### Requirement: The renderer calls the backend only through an allowlist
The main process SHALL expose a fixed set of backend actions to the renderer, validate every parameter, and build each protocol request itself; the renderer SHALL NOT send an arbitrary action id, command line or path.

#### Scenario: Unlisted action
- **WHEN** the renderer requests an action that is not in the allowlist
- **THEN** the request is rejected with a validation error and nothing is sent to the backend

#### Scenario: Invalid parameter
- **WHEN** the renderer sends a parameter that fails its rule
- **THEN** the request is rejected before any backend call

### Requirement: Scans show progress and can be cancelled
The application SHALL run a scan as a backend job, display its progress events, and offer cancellation that reports a partial outcome without implying absence.

#### Scenario: Progress shown
- **WHEN** a confirmed scan is running
- **THEN** the user sees checkout progress from `scan.progress` events

#### Scenario: Cancel
- **WHEN** the user cancels a running scan
- **THEN** the job is cancelled via `system.cancel` and the outcome is shown as partial
