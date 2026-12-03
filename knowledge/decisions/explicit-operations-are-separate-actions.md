---
type: Decision
title: "Scans, Writes, and Integrations Are Separate Explicit Actions"
description: A query never scans, writes, or contacts another system; those operations are separate actions the user's client starts deliberately, and they are not switched on or off by configuration.
tags: [adr, cli, actions, side-effects]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-12-03T00:00:00Z }
sources:
  - id: exp
    resource: /concepts/explicit-operations.md
    title: Explicit Operations
  - id: cli
    resource: /architecture/cli-interface/dependencies-status-refresh.md
    title: Dependencies, Index Status, and Refresh Tools
---

# Status

Proposed (draft). It supersedes [Refresh and Integration Tools Are Disabled by Default](explicit-tools-disabled-by-default.md).

# Context

The earlier decision hid the refresh and integration operations from coding agents unless configuration enabled them, because an agent that can start scans or push data to a cloud service can cause expense, writes, and exposure the user did not choose. The consumer of the backend is now the desktop application and the command line, both driven by the user, and the scan is a managed job the user starts, watches, and can cancel.

# Decision

Read actions are always available and never scan, write, or contact another system. A scan, a write to the index or to local metadata, and any later synchronization or discovery are separate actions. A client starts one only on the user's explicit request: the desktop application behind a confirmation, the command line as a command. There is no configuration switch that hides them. A scan runs as a job with progress and cancellation, and one scan runs at a time. Operations that send data to another system (synchronization, remote discovery) stay separate actions with their own explicit start, whatever else changes.

# Alternatives considered

- **Hide the operations behind a configuration switch.** It protected against an agent starting work, but the user-driven clients need them always, and a switch that is always on protects nothing.
- **Fold a refresh into queries.** Convenient, but a query would then change state and take time unpredictably.

# Consequences

- A coding agent that runs the command line can start a scan like any user, so agent instructions say to ask the user before refreshing.
- The explicit start, the confirmation, and the single running scan are the safeguards, not enablement.
- Later integrations still need their own decision on credentials and exposure.

# Related

- [Explicit Operations](/concepts/explicit-operations.md)
- [The Backend Runtime Is an AdharaSutra Application](cli-runtime-on-adhara-sutra.md)
