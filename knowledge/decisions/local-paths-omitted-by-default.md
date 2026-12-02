---
type: Decision
title: "Results Omit Local Paths by Default"
description: Tool results contain no absolute local paths unless the user enables them.
tags: [adr, cli, privacy, paths]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-10-26T12:00:00Z }
sources:
  - id: sec
    resource: /architecture/security-and-privacy/interface-and-credentials.md
    title: Interface Security and Credential Management
  - id: cli
    resource: /architecture/cli-interface/errors-pagination-security.md
    title: Errors, Pagination, and Security
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A path reveals usernames and directory structure, and agents rarely need it to answer a question. Some workflows do want it.

# Decision

Omit absolute paths from tool results by default and say whether a local checkout is available. A configuration setting enables paths for the local client. A path from another device is never shown. Evidence uses repository-relative paths.

# Alternatives considered

- **Always include paths.** Convenient, but leaks structure into every agent context.

# Consequences

- Some workflows need one configuration step.
- Results are safer to share and log.

# Related

- [CLI Interface](/architecture/cli-interface.md)
