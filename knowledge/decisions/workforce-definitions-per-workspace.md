---
type: Decision
title: "Workforce Definitions Belong to One Workspace"
description: Scopes, teams, stages, templates, workflows and employees are stored per workspace, keyed like rules and skills, with an optional explicit copy from another workspace.
tags: [adr, workforce, scope, workspace, local-first]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: workforce
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: rules
    resource: /concepts/workspace-rules.md
    title: Workspace Rules
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A workforce defines how a kind of project is delivered: scopes, teams, stages, roles, task templates, workflows, skills and AI employees. Vyasa already keeps per-workspace rules and skills under a key derived from the workspace root. A workforce could instead be one catalogue shared by every workspace of the installation.

# Decision

Workforce definitions belong to one workspace and live under `<data>/workforce/<workspace-key>/`, using the same key and file pattern as rules and skills. A person may copy a definition explicitly from another workspace, but no definition is shared or synchronized implicitly. Employees, projects, tasks, runs and work records are also scoped to that workspace.

# Consequences

Unrelated projects never mix in one catalogue; backing up or removing a workspace carries its workforce with it; a definition reused in several workspaces is copied and then owned by each, so later edits do not propagate. The alternative of moving a shared definition later needs an explicit import or promotion step.

# Alternatives Considered

* **One global catalogue for the installation.** Rejected: it mixes unrelated projects, makes removal ambiguous, and contradicts the per-workspace boundary already used by rules and skills.
* **Per workspace with implicit sharing by reference.** Rejected: a definition edited in one workspace would silently change another, and ownership would be unclear.

See [Local Project Workforce](../concepts/local-workforce.md).
