---
type: Decision
title: "Starting a Workforce Project Is Idempotent"
description: A project start carries a request key over the workspace, scope, workflow, workflow version and name; repeating it returns the existing project instead of creating duplicate tasks.
tags: [adr, workforce, planning, idempotency, tasks]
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

Starting a project creates one task per workflow step. A client may retry a request after a timeout, a person may press start twice, or the same plan may be confirmed again. Without a guard, each retry would create another project and another set of tasks, and the work would be duplicated.

# Decision

A project carries a request key derived from the workspace, scope, workflow, workflow version and project name, with a unique constraint in the index. Starting a plan creates the project and tasks in one transaction and marks the plan used. Repeating the same start, whether through the same used plan or a new identical plan, returns the existing project and its tasks and creates nothing new.

# Consequences

Retries are safe and a repeated confirmation is harmless. Two genuinely different projects of the same workflow need different names, or a later explicit clone action. The request key includes the workflow version, so starting the same name after the workflow changes is a different request and can create a new project; this is deliberate, because the work is different.

# Alternatives Considered

* **No idempotency; rely on the client not to retry.** Rejected: a timeout or double click would duplicate tasks.
* **Deduplicate by task title.** Rejected: titles repeat across projects and are not a stable identity.
* **Make the plan id the only key.** Rejected: a new identical plan would still duplicate the project.

See [Local Project Workforce](../concepts/local-workforce.md) and [Explicit Operations](../concepts/explicit-operations.md).
