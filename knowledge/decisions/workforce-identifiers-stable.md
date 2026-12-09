---
type: Decision
title: "Workforce Identifiers Are Readable and Never Reused"
description: A workforce record gets a readable slug plus a local sequence, and a retired identifier is never reassigned, so old evidence cannot attach to a new record.
tags: [adr, workforce, identity, employees, evidence]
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

Scopes, teams, roles, workflows and employees must be referenced from files, plans, tasks, briefs and evidence without a central server. An opaque identifier is hard to read in a file or a brief; a content-derived identifier changes when the content changes; a reused identifier would attach earlier projects, tasks or evidence to a different record.

# Decision

Derive a readable slug from the scope and the record (for example `desktop-spec-author`), then append a local sequence stored in the index. Assign the identifier once, keep it for the life of the record, and never reassign it after the record is retired. References store the identifier, not the display name.

# Consequences

Files and briefs stay readable and a person can recognise a record by its id; the index owns the sequence, so identifiers are stable without a server. Retirement preserves history because the old id continues to point only at the retired record. Renaming a record does not change its id, and a repeated name therefore gets a new id.

# Alternatives Considered

* **Random UUID.** Rejected: collision-free but unreadable in definitions, briefs and evidence.
* **Content hash.** Rejected: an edited goal or skill would change the id and break existing references.
* **Name as the identifier.** Rejected: two employees or roles may share a name, and a rename would break history.

See [Local Project Workforce](../concepts/local-workforce.md).
