# Change Proposal: be-repository-lifecycle-workspaces

## Why

People cannot manage workspace roots or record which indexed projects they consider active or inactive. Search exposes only one of the two workspace and technology filters at a time in the desktop application. Users need a combined inventory and explicit management operations.

## What Changes

- Add a user-managed local project activity designation: active, inactive, or unknown. Keep it distinct from scan availability and project-declared lifecycle.
- Add a validated operation to register a workspace root without discarding existing settings or names.
- Expose activity in indexed searches and project details, and allow activity, workspace, and technology filters together.
- Compose these capabilities in the desktop application with a management action and an inventory view.

## Scope and constraints

The backend owns local persistence, configuration and CLI contracts; the desktop owns interaction and IPC wiring. Existing workspace naming remains supported. An activity edit is explicit, does not scan or alter a repository, and cannot be inferred from age, scan failures, or missing files. Existing projects begin unknown. Root paths and annotations remain local. Configuration and index errors must be surfaced without replacing existing data. No synchronization or remote-provider behavior is added.

## Risks and verification

Migrations must preserve existing indexes and annotations through scans and reopen. Configuration updates must preserve other TOML settings and reject duplicates or overlapping roots without losing data. Tests cover successful and invalid edits, upgrades, combined filters, pagination, concurrency or write failures, and desktop integration using disposable data.

## Knowledge References

- `knowledge/concepts/local-repository-activity.md`: ownership and separation of activity from observations.
- `knowledge/concepts/workspace-names.md`: local root names do not change root identity.
- `knowledge/concepts/field-ownership.md`: explicit owner and no silent overwrites.
- `knowledge/decisions/configuration-file-format-and-location.md`: root normalization and validation.

## Traceability

Change: `be-repository-lifecycle-workspaces`. Branch: `feature/be-repository-lifecycle-workspaces`. Phase: local desktop inventory. The workspace and activity operations are independent implementation slices.
