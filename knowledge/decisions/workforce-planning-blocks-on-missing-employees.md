---
type: Decision
title: "Planning Blocks on a Missing Employee, Never Guesses"
description: A workforce plan stops and names each role and step without a willing employee, and creating or choosing an employee stays a separate explicit act.
tags: [adr, workforce, planning, employees, consent]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: workforce
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: explicit
    resource: /concepts/explicit-operations.md
    title: Explicit Operations
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A workflow step names a role, and a project plan turns each step into a task. A role may have no active employee, one employee, or several. Guessing an assignee would put work on someone the person did not choose; auto-creating an employee would add a record the person did not review.

# Decision

Planning never guesses. A plan lists every step whose role has no active employee and blocks until the gap is resolved. When a role has several active employees, the plan lists the candidates and blocks until the request names one, rather than choosing by order or recency. Creating an employee and choosing an assignee are separate explicit actions.

# Consequences

The person always knows who owns each task before anything is created. A new scope may need employees created before its workflow can start, which is the intended onboarding step. Plans show gaps instead of hiding them. The alternative of a deterministic default assignee would be less work for the person but would silently decide ownership.

# Alternatives Considered

* **Auto-create an employee from the role template.** Rejected: it adds an unreviewed record and hides a decision.
* **Assign the first active employee.** Rejected: identifier order is arbitrary and may put work on the wrong person.
* **Create the task unassigned.** Rejected: an unowned task sits in the plan and can be forgotten.

See [Local Project Workforce](../concepts/local-workforce.md) and [Explicit Operations](../concepts/explicit-operations.md).
