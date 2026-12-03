---
type: Architecture
title: "Vyasa (व्यास) — CLI Interface"
description: actions, parameters, response conventions, error codes, and limits exposed to coding agents.
tags: [cli, interface, contracts]
status: draft
generated: { by: human:nikhil-vijayakumar, at: 2026-10-26T00:00:00Z }
---
# Vyasa (व्यास) — CLI Interface

Related architecture:

- [system-architecture](/architecture/system-architecture.md)
- [data-model](/architecture/data-model.md)
- [scanning-and-evidence](/architecture/scanning-and-evidence.md)

## Summary

This document defines the CLI interface through which OpenCode, Claude Code, and other client applications access Vyasa's workspace intelligence.

## Parts

This concept is split into parts so each can be read on its own. Section numbers in the table are those of the original document, so references such as "§9.11" resolve to the part that contains them.

| Part | Sections | What it answers |
|---|---|---|
| [Purpose, Principles, Transport, and Action Inventory](cli-interface/purpose-and-principles.md) | §1–5 | Why the interface exists, its design principles, server responsibilities, transport, and the action list. |
| [Shared Response Conventions](cli-interface/response-conventions.md) | §6 | The response envelope, identifiers, missing values, evidence objects, observation status, and freshness. |
| [Search and Project Details Actions](cli-interface/search-and-details.md) | §7–8 | Contracts for project.search and project.get. |
| [Project Context and Related Projects Actions](cli-interface/context-and-related.md) | §9–10 | Contracts for project.context and project.related. |
| [Dependencies, Index Status, and Refresh Actions](cli-interface/dependencies-status-refresh.md) | §11–13 | Contracts for project.dependencies, index.status, and the optional scan.run. |
| [Errors, Pagination, and Security](cli-interface/errors-pagination-security.md) | §14–16 | Error codes and shape, validation, pagination, response limits, and the interface security rules. |
| [Later Phases and Client Configuration](cli-interface/phases-and-client-config.md) | §17–19 | How Sheets and remote operations attach later, and how clients launch the server. |
| [Testing, Package Layout, and Decisions](cli-interface/testing-and-decisions.md) | §20–24 | Contract and compatibility testing, the proposed package layout, open decisions, and acceptance. |
