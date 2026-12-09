---
type: Decision
title: "The First Workforce Release Reads OpenSpec Context Only"
description: A brief may include an existing OpenSpec change, its specifications and its tasks, but the workforce never creates or edits OpenSpec files in the first release.
tags: [adr, workforce, openspec, briefs, ownership]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: workforce
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: ownership
    resource: /concepts/field-ownership.md
    title: Field Ownership
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A specification task needs the current OpenSpec change as context. Letting an AI employee create or edit that change would make the workforce a writer of repository files, which needs its own approval, ownership and sandbox model. The first release is deliberately read-only toward repositories.

# Decision

The first release may read an existing OpenSpec change, its specifications and its tasks as bounded brief context. It does not create, edit, archive, or delete an OpenSpec file, and it does not write any repository file. Writing work is a later, separately approved change with its own security model.

# Consequences

A specification task can be briefed with the change it belongs to without giving the workforce write access. Any change to the OpenSpec files remains a person's or a coding agent's separate action. A future write-capable release must define approval, scope and rollback before it touches a repository.

# Alternatives Considered

* **Let employees create and edit OpenSpec changes now.** Rejected: it crosses the repository write boundary before an approval and security model exists.
* **Exclude OpenSpec entirely.** Rejected: a specification task would lose the context it needs.

See [Local Project Workforce](../concepts/local-workforce.md) and [Field Ownership](../concepts/field-ownership.md).
