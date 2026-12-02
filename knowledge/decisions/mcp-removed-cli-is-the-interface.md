---
type: Decision
title: "Vyasa Exposes No MCP Server; the Command Line Is the Interface"
description: The backend offers no Model Context Protocol server; every operation is reached through the command line and its protocol mode, and coding agents use the command line like any other client.
tags: [adr, cli, mcp, interface]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-12-03T00:00:00Z }
---

# Status

Proposed (draft). It supersedes [stdio-Only MCP Transport](stdio-only-mcp-transport.md), whose transport no longer exists.

# Context

The model-protocol server served coding agents. The consumer of the backend is now the desktop interface, which needs sessions, progress and cancellation that the tool protocol does not model. Two adapters over one set of operations doubled the contract to keep consistent, pinned tool descriptions, and added an optional SDK dependency.

# Decision

Remove the MCP server, its launcher, its optional dependency and its pinned tool list. Every behavior it exposed stays available as an operation of the backend application (see [The Backend Runtime Is an AdharaSutra Application](cli-runtime-on-adhara-sutra.md)): the same inputs, the same results, the same error codes. Text read from repositories remains untrusted data in every result.

# Alternatives considered

* Keep the server as an optional adapter: cost without a current consumer.
* Keep it frozen: unmaintained code diverges from the operations it wraps.

# Consequences

* Coding agents run the command line, or the protocol mode, like any client; nothing is installed for them.
* Guidance that told agents which tool to call is rewritten in terms of operations.
* Earlier knowledge that describes the tool interface is retired or rewritten for the operations.
