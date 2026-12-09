# Change Proposal: be-workforce-chakra-sync

- **Change ID:** `be-workforce-chakra-sync` — branch `feature/be-workforce-chakra-sync` (roadmap phase P4)
- **Depends on:** `be-workforce-chakra-parity`, `be-workforce-chakra-bundle`

## Why

Teams that run both Vyasa (local codebase intelligence + OpenSpec/OKF delivery) and Chakra (`Samanvaya`, `Yojana`, `Kaala`) need an explicit, opt-in way to push Vyasa's approved definitions, employees, projects, sprints, and `WorkLog`/`TimeLog` runs directly into a configured local Chakra CLI/backend—or pull Samanvaya workflows from Chakra—without making Chakra a required dependency for solo Vyasa users.

## What Changes

- **workforce-chakra-sync** (new capability `workforce_chakra_sync: 1`):
  - **Opt-in configuration:** Configure Chakra CLI command/path (`CHAKRA_CLI` / workspace setting) and target `app` id; never auto-invoked during normal Vyasa operations.
  - **Explicit push/pull (`workforce.chakra.push` / `workforce.chakra.pull` / `workforce.chakra.status`):**
    - `push`: Exports `chakra-bundle/1` and dispatches via `chakra` JSON CLI / `adhara-sutra` protocol (or an injected transport in tests), recording `last_synced_at` and per-record sync state in `workforce_chakra_sync` (migration `0025`).
    - `pull`: Queries Chakra `studio.*` / `workflow.*` actions, validates as untrusted input, and imports into Vyasa with `quarantine[]` reporting.
    - `status`: Read-only check of configured Chakra target and pending/dirty records.

Excluded: automatic background sync, Google Sheets OAuth, or modifying Chakra's own database files directly (always goes through Chakra's CLI/IPC contract).

## Knowledge References

- `knowledge/concepts/local-workforce.md` — Chakra is never a required runtime dependency
- `knowledge/concepts/explicit-operations.md` — sync is an explicit user-triggered operation
- `knowledge/concepts/untrusted-content.md` — remote/external responses are untrusted data
