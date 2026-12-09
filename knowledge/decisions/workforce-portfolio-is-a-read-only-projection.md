---
type: Decision
title: "The Workforce Portfolio Is a Read-Only Projection"
description: Scope coverage and work progress are derived at read time from links, definitions and the planning index; no snapshot is stored and no project fact is owned.
tags: [adr, workforce, portfolio, read-only, ownership]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: workforce
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: ownership
    resource: /concepts/field-ownership.md
    title: Field Ownership
  - id: freshness
    resource: /concepts/freshness-and-staleness.md
    title: Freshness and Staleness
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A scope may link one or more indexed projects, and the workforce records employees, approved workflows, projects, tasks and runs for that scope. A person wants to see coverage and progress across those links: which projects still exist, which roles have no active employee, which workflows are still approved, how many tasks are pending or blocked, and which finished work has no evidence.

That view can be built from four kinds of input: the scope's definition files, its employees, the workflow approval state, and the planning and run tables. None of those inputs is a portfolio record. Storing a separate portfolio snapshot would duplicate facts that already have an owner and would go stale without anyone noticing. Rescanning projects at query time would hide work and could overwrite the index.

# Decision

The portfolio is a read-only projection computed when it is asked for. It reads the workspace's workforce definitions, employees and approvals, then joins them to the planning projects, tasks and runs in the same workspace. It reports linked and missing projects, active and retired employees, role coverage, workflow approval, task status counts and tasks without evidence.

It never stores a portfolio snapshot, never writes a definition, task, project, run or repository file, and never refreshes or rescans the index. Linked projects are resolved against the index; a link that no longer resolves is reported as missing rather than dropped. Project facts stay owned by the index, and index freshness is reported as the index reports it.

# Consequences

The view is always consistent with the current definitions and index at the moment it is read, at the cost of recomputing joins on each request. There is no second project registry and no hidden cache to invalidate. Because the portfolio does not refresh, a stale index stays visibly stale instead of appearing freshly checked. A missing project and an uncovered role are visible gaps, not failures that stop the rest of the report.

# Alternatives Considered

* **Store a portfolio snapshot table.** Rejected: it duplicates project, task and approval facts, needs invalidation on every write, and can disagree with its sources.
* **Rescan linked projects during the query.** Rejected: a query would perform hidden work, and scanning is a separate explicit action with its own limits.
* **Keep a separate portfolio project registry.** Rejected: it creates a second owner for project facts and drifts from the index.
* **Report per-project freshness the index cannot establish.** Rejected: the index reports freshness for itself and observation state per project; inventing a per-project freshness value would overstate certainty.

See [Local Project Workforce](../concepts/local-workforce.md), [Field Ownership](../concepts/field-ownership.md) and [Freshness and Staleness](../concepts/freshness-and-staleness.md).
