# Change Proposal: be-workforce-chakra-bundle

- **Change ID:** `be-workforce-chakra-bundle` — branch `feature/be-workforce-chakra-bundle` (roadmap phase P4)
- **Depends on:** `be-workforce-chakra-parity`
- **Related changes:** `be-workforce-chakra-sync`

## Why

Once Vyasa's local workforce schema matches Chakra's `dharma.sqlite` (`Samanvaya` definitions, `Yojana` projects/sprints, `Kaala` work/time records), users need a portable, offline, inspectable way to export Vyasa data into Chakra (or import Samanvaya workflow bundles into Vyasa) without requiring a live Chakra process or login.

## What Changes

- **workforce-chakra-bundle** (new capability `workforce_chakra_bundle: 1`):
  - **Export (`workforce.bundle.export`):** Exports a scope's definitions (`divisions`, `stages`, `role_templates`, `task_templates`, `workflows`), `virtual_employees`, `skills`, `studio_projects`, `sprints`, `tasks`, and `worklog`/`timelog` entries (converting `elapsed_ms` to `duration_s` and `hours`) as a versioned JSON bundle (`schema_version: "chakra-bundle/1"`).
  - **Import (`workforce.bundle.import`):** Imports a versioned bundle into a workspace scope additively. Valid records are written atomically; invalid/conflicting records are isolated in a `quarantine[]` report (matching Mūla/Arpaṇa's quarantine pattern) rather than silently dropped or corrupting existing data.

Excluded: live Chakra IPC or Google Sheets sync (`be-workforce-chakra-sync`).

## Knowledge References

- `knowledge/concepts/local-workforce.md` — optional versioned Chakra bundle compatibility
- `knowledge/concepts/untrusted-content.md` — imported bundles are untrusted input
- `knowledge/concepts/field-ownership.md` — no project facts or credentials exported/imported
