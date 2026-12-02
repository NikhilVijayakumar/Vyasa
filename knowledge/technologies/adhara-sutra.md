---
type: Technology
title: "AdharaSutra and its Line Protocol"
description: The application framework Vyasa's backend runs on, its newline-delimited JSON protocol, the guarantees of standard output, and why result text is an injection surface.
tags: [adhara-sutra, cli, protocol, jobs]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-12-03T00:00:00Z }
stale_after: 2027-03-03T00:00:00Z
sources:
  - id: cli
    resource: /architecture/cli-interface.md
    title: CLI Interface
  - id: pur
    resource: /architecture/cli-interface/purpose-and-principles.md
    title: Purpose, Principles, Transport, and Action Inventory
---

# What it is

A Python framework (`nikhi-adhara-sutra`) for command-line applications. An application registers named actions and background jobs; the framework serves them over a line protocol, manages services and configuration, and reports structured errors, progress events, and cancellation.[^cli]

# The protocol

- One JSON object per line on standard input (requests) and standard output (responses and events). Requests carry a protocol version, a caller-chosen request identifier, an action name, and a payload.
- **Standard output belongs to the protocol.** Anything else printed there corrupts the stream. Diagnostics go to standard error as structured records, with values under sensitive keys redacted.
- A persistent session starts with a handshake that reports the application, its version, and the supported protocol versions. Requests in a session run one at a time; a job runs beside them.
- The process inherits the launching user's authority. There is no separate authentication and no network listener.

# Actions, jobs, and errors

An action returns one JSON result. A job is submitted by an action and returns an identifier at once; it emits progress events carrying that identifier, can be cancelled, and ends in a terminal state read from a status request. Cancellation is cooperative: work in progress finishes before the job stops.

A failure is an error object with a stable `code`, a category, a message, and a retryable flag. The framework knows its own codes; an application may raise its own codes, which pass through as the `code` value while the framework labels their category generically. Callers therefore key on `code`.

# Risks to design for

- Results are read by people and by programs that may feed them to a model. Text copied from repositories can try to steer a reader, so results carry repository text as typed, bounded data and the application never interprets it.
- A client may call in loops. Keep read actions cheap, bounded, and free of side effects.[^pur]
- A blocking operation inside a request stalls the session; long work belongs in a job.

# Related

- [CLI Interface](/architecture/cli-interface.md)
- [The Backend Runtime Is an AdharaSutra Application](/decisions/cli-runtime-on-adhara-sutra.md)
- [Untrusted Content](/concepts/untrusted-content.md)

[^cli]: CLI Interface
[^pur]: Purpose, Principles, Transport, and Action Inventory
