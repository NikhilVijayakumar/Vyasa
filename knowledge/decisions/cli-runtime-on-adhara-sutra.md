---
type: Decision
title: "The Backend Runtime Is an AdharaSutra Application"
description: Every backend operation is an action on one AdharaSutra application; the command line and the desktop interface are thin adapters over those actions.
tags: [adr, cli, runtime, protocol, adhara-sutra]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-12-03T00:00:00Z }
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

The desktop interface needs long-lived, observable and cancellable operations (a scan with progress) and structured errors. Spawning a command line per call with ad hoc output offers none of these. The framework AdharaSutra (`nikhi-adhara-sutra`) provides an application object with registered actions and jobs, a newline-delimited JSON protocol with a handshake, progress events, cancellation, structured logging with redaction, and a Node client.

# Decision

Define each operation once, as an action registered on a single application named `vyasa`. Results keep the existing envelope (`schema_version`, `data`) and the existing error codes, which travel as the protocol error `code`. A scan runs as a managed job that emits progress events. The command line dispatches to the same operations, and `serve --persistent` speaks the protocol on standard input and output only. Standard output carries protocol messages only; diagnostics go to standard error.

# Alternatives considered

* Keep a command line with ad hoc JSON and one process per call: no session, progress or cancellation.
* Write a bespoke JSON-RPC layer: duplicates protocol, error, job and redaction behavior the framework already tests.
* Keep a tool-protocol server as the interface: heavier dependency, shaped around tools rather than the application, and the interface's consumer is the desktop application, not a coding agent.

# Consequences

* The backend gains its first runtime dependency, which must be pinned to a tested range.
* The framework's error categories cover only its own codes; Vyasa codes pass through as the `code` value and the caller keys on `code`.
* One implementation backs both adapters, so parity between the command line and the actions is tested.
