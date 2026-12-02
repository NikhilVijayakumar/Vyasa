# Change Proposal: be-adhara-cli-runtime

## Why

Vyasa's backend is shaped around MCP: the logic sits behind an argparse CLI and an MCP server, and the desktop UI has
no defined way to call it. The product direction (see sibling project ChitraKathaSutra) is **logic in the CLI, UI calls
the CLI**. AdharaSutra (`pip install nikhi-adhara-sutra`) is the owner's CLI-first Python framework: one `Application`
with registered actions and jobs, a newline-delimited JSON protocol, persistent sessions, progress events and an
Electron bridge. Building the CLI on it gives the UI one stable contract and the CLI managed state, jobs, logging and
diagnostics.

## What Changes

- **tech-01-backend-adhara-runtime** (new): the `vyasa` backend is an AdharaSutra `Application`. Every existing query,
  scan, workspace and project operation is a registered action with a stable `domain.verb` identifier; the scan is a
  managed job that emits progress events.
- The human CLI (`vyasa scan`, `vyasa query ...`, `vyasa workspace ...`, `vyasa project ...`) keeps working and
  dispatches to the same actions, so there is one implementation.
- `vyasa serve --persistent` (also `python -m vyasa serve --persistent`) serves the protocol for the desktop UI.
- `nikhi-adhara-sutra` becomes the first runtime dependency of the backend (today `dependencies = []`).
- Application and domain code do not change behavior; only the adapter layer is added.

Out of scope: removing MCP (`be-remove-mcp`), packaging (`be-cli-build-and-install`), the UI client (`ui-cli-bridge`).

## 1. Problem and Motivation

### Current Situation

`src/vyasa/adapters/cli/main.py` is an argparse front end over `application/query.py` and the scanning use cases.
`src/vyasa/adapters/mcp/server.py` is a second front end. Neither offers sessions, progress events or job control; a
scan blocks until it ends.

### Problem

The UI needs long-lived, cancellable, observable operations (scan with progress) and structured errors. A per-call
subprocess with argparse and ad hoc JSON does not provide them, and a second protocol (MCP) multiplies the surface to
keep consistent.

### Evidence

- `src/vyasa/adapters/cli/main.py` and `src/vyasa/adapters/mcp/server.py` are the two adapters.
- `openspec/specs/desktop-query/spec.md` defines the machine-readable query contract the UI would reuse.
- AdharaSutra README: actions, jobs, `context.emit`, persistent mode, `system.hello`/`system.help`, exit codes 0-10.

## 2. Desired Outcome

### Goals

- [ ] One application object owns every backend operation; adapters only translate.
- [ ] Responses keep the existing `schema_version` + `data` shapes so desktop-query consumers do not break.
- [ ] A scan runs as a job with progress events and can be cancelled.
- [ ] `adhara verify` passes for the Vyasa backend, with any exception recorded in a baseline.

### Success Criteria

- [ ] Every `vyasa query <op>` result equals the matching action's result (a parity test).
- [ ] `system.hello` reports app name `vyasa`, the backend version and protocol `1.0`.
- [ ] A persistent session runs search, details and a scan job without restarting the process.
- [ ] Exit codes follow the framework table; the human CLI maps them to the existing non-zero behavior.

## 3. Open Questions

- Decided (owner): the CLI is the only interface; the human argparse commands stay as a thin adapter over the actions.
- Which AdharaSutra release is the floor? Planned `>=1.0.1` (PyPI lists 1.0.0 and 1.0.1; the source tree reads 0.1.0).
