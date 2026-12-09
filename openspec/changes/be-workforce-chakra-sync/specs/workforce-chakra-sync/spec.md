## Purpose

Provide an explicit, opt-in sync adapter between Vyasa's local workforce and a configured Chakra CLI (`Samanvaya` / `Yojana` / `Kaala`), keeping Vyasa 100% functional offline when Chakra is absent.

## ADDED Requirements

### Requirement: Opt-in Chakra configuration and status
The system SHALL keep Chakra sync disabled by default and SHALL report configuration status via `workforce.chakra.status` without launching Chakra or failing when Chakra is absent.

#### Scenario: Status when Chakra is not configured
- **GIVEN** a workspace with no Chakra CLI configured
- **WHEN** `workforce.chakra.status` is called
- **THEN** it returns `configured: false` and `pending_runs` count without error

### Requirement: Explicit push and pull through Chakra CLI contract
The system SHALL push local definitions, sprints, tasks, and submitted runs (`WorkLog`/`TimeLog`) to Chakra via `workforce.chakra.push` and pull Samanvaya definitions via `workforce.chakra.pull`, treating Chakra responses as untrusted data and recording sync watermarks in `workforce_chakra_sync`.

#### Scenario: Push records submitted runs idempotently
- **GIVEN** a configured Chakra transport and two submitted runs
- **WHEN** `workforce.chakra.push` is called twice
- **THEN** the first push sends both runs and records them synced
- **AND** the second push sends zero duplicate runs
