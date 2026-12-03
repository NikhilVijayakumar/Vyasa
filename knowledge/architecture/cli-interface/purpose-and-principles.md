---
type: Architecture
title: "CLI Interface: Purpose, Principles, Transport, and Action Inventory"
description: Why the interface exists, its design principles, server responsibilities, transport, and the action list.
tags: [cli, interface, contracts]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-10-26T12:00:00Z }
sources:
  - id: parent
    resource: /architecture/cli-interface.md
    title: CLI Interface
---

# CLI Interface: Purpose, Principles, Transport, and Action Inventory

*Sections 1–5 of [CLI Interface](/architecture/cli-interface.md).*

## 1. Purpose

This document defines the CLI interface through which OpenCode, Claude Code, and other client applications access Vyasa's workspace intelligence.

It specifies:

- backend responsibilities and transport.
- Public action names and input parameters.
- Response schemas and pagination.
- Evidence, provenance, freshness, and uncertainty.
- Error handling and compatibility.
- Read-only guarantees.
- Extension rules for Google Sheets and remote repository discovery.

The interface is a contract between Vyasa and its clients. Internal modules, SQLite tables, and scanning implementations may evolve without requiring unnecessary changes to this contract.

## 2. Design Principles

### 2.1 Query First

The primary purpose of the CLI interface is to answer questions about projects.

Agents should be able to:

- Find projects by name, technology, domain, or other indexed metadata.
- Retrieve a project's profile and repository information.
- Understand what a project does, where its documentation lives, and what evidence supports those details.
- Discover related projects and reusable solutions.
- Inspect declared dependencies and relationships.
- Understand index freshness and scanning coverage.

### 2.2 Read-Only Project Knowledge

actions must not create, edit, or delete project-owned metadata.

The interface must not expose actions such as:

- `update_project_profile`
- `edit_project_metadata`
- `delete_project`
- `write_project_documentation`

Vyasa owns its generated index, not the contents of the projects it indexes.

An explicitly invoked index refresh may update Vyasa's own index and scan history, but it must not modify repository files or canonical profiles.

### 2.3 Evidence-Aware Responses

Project information must distinguish:

- Values explicitly declared by a project.
- Values detected from supported repository metadata.
- Values imported from a shared registry.
- Values observed from a remote provider.
- Values that remain unknown or unresolved.

When evidence is available, the response should identify the source and relevant location.

### 2.4 Stable Contracts

Action names, parameter meanings, status values, and response structures must be documented and versioned.

Adding optional response fields should be preferred over changing existing fields incompatibly.

### 2.5 No Hidden Expensive Work

A search or detail query must not silently trigger a full workspace scan, Google Sheets synchronization, or remote API discovery.

Queries operate on the available index and communicate its freshness.

---

## 3. Backend Responsibilities

The backend is an adapter over Vyasa's application services. It is not the scanner, identity resolver, or database itself.

```mermaid
flowchart TD
    A["Desktop UI / Command Line / Other Client"]
    B["Vyasa Backend (AdharaSutra application)"]
    C["Input Validation"]
    D["Application Query Services"]
    E["Project and Evidence Model"]
    F["SQLite Local Index"]
    G["Local Scanner"]
    H["Google Sheets Adapter — Phase 2"]
    I["GitHub / Bitbucket Adapters — Phase 3"]

    A --> B --> C --> D --> E --> F
    G --> F
    H --> E
    I --> E
```

The diagram represents logical responsibilities, not a requirement that every adapter be active simultaneously.

The backend must:

1. Register supported actions and their schemas.
2. Validate arguments.
3. Invoke application services.
4. Return structured, bounded results.
5. Surface errors consistently.
6. Enforce read-only behaviour at the interface boundary.
7. Avoid leaking credentials, local secrets, or unintended filesystem details.

Business rules must remain in the application and domain layers rather than being duplicated in action handlers.

---

## 4. Transport and Runtime

### 4.1 Initial Transport

**Decision: a newline-delimited JSON protocol over standard input/output**, served by `vyasa serve --persistent`. The command line offers the same operations as commands.

Benefits:

- Works naturally for a desktop application that launches the backend as a child process.
- Does not require a network listener.
- Keeps the initial deployment simple.
- Avoids exposing a local service to the network unnecessarily.

The backend is an AdharaSutra application; see [The Backend Runtime Is an AdharaSutra Application](/decisions/cli-runtime-on-adhara-sutra.md) and [AdharaSutra and its Line Protocol](/technologies/adhara-sutra.md).

### 4.2 Runtime Behaviour

The backend must:

- Start using validated configuration.
- Initialize the local index connection safely.
- Register only actions available in the current deployment.
- Emit protocol messages on standard output only.
- Send operational logs to standard error, never into the protocol stream.
- Fail clearly if essential configuration or index initialization fails.
- Close resources cleanly during shutdown.

### 4.3 Phase Capabilities

| Capability | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|
| Search indexed projects | Yes | Yes | Yes |
| Retrieve project details | Yes | Yes | Yes |
| Retrieve evidence-backed context | Yes | Yes | Yes |
| Discover related projects | Yes | Yes | Yes |
| Retrieve dependency information | Yes | Yes | Yes |
| Inspect local index status | Yes | Yes | Yes |
| Refresh local index | Yes, if enabled | Yes | Yes |
| Query shared registry-only projects | No | Yes | Yes |
| Synchronize Google Sheets | No | Yes | Yes |
| Discover remote repositories | No | No | Yes |
| Inspect remote repository metadata | No | No | Yes |

A action that is unavailable in the current phase must not return fabricated or empty success results. The capability must either be omitted from registration or report a clearly defined unsupported-capability error.

---

## 5. Public Action Inventory

The following names form the proposed initial interface contract.

| Action | Purpose | Reads index | May change Vyasa state |
|---|---|---:|---:|
| `project.search` | Search and filter indexed projects | Yes | No |
| `project.get` | Retrieve a project's structured record | Yes | No |
| `project.context` | Retrieve an evidence-backed project briefing | Yes | No |
| `project.related` | Discover candidate or confirmed relationships | Yes | No |
| `project.dependencies` | Retrieve declared dependencies and known project links | Yes | No |
| `index.status` | Report index freshness, coverage, and scan status | Yes | No |
| `scan.run` | Refresh the local generated index | Yes | Yes |

The first six actions are read-only queries. `scan.run` is a separate operational capability: an explicit job that a query never starts.

The server must not require the client to use `scan.run` before every query.
