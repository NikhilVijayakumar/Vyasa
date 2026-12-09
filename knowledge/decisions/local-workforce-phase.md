---
type: Decision
title: "A Local Workforce Layer Is Phase 4, Native to Vyasa"
description: Vyasa adds locally stored scopes, teams, workflows and AI employees as phase 4, generalising the workspace-rules crew engine; Chakra is a design reference, not a dependency or login.
tags: [adr, workforce, roadmap, local-first, agents]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
---

# Status

Proposed (draft).

# Context

Vyasa indexes projects and helps coding agents understand them. The owner wants to go one step further: define a scope for a kind of project, describe the teams and workflows that deliver it, and create AI employees that can carry its tasks, with the full definition kept locally. Chakra and Samanvaya already demonstrate this model, but they carry a company login, a shared master-data service, and a separate studio database. Vyasa cannot depend on that account or service.

The existing workspace-rules feature already has the pieces this needs: crews of agent personas with roles, goals and backstories; ordered tasks; shared skills; approval bound to an exact version; planned runs; and untrusted, evidence-bounded results.

# Decision

Add a **local workforce layer** as phase 4 of Vyasa, native to this product:

- It defines scopes, teams (divisions), stages, role templates, task templates, workflows, skills, and AI employees.
- It plans a project by instantiating a workflow: one task per step, assigned to the employee for its role, with dependencies wired.
- It assembles a brief for a task from the employee, the task template, the skills, the OKF knowledge paths, the OpenSpec context, and the outputs of earlier steps.
- It records plans, tasks, runs, approvals, evidence, time, and tokens locally.
- It generalises the workspace-rules crew engine: a rule is a workflow of kind `evaluate`, and personas become employees when a scope instantiates them.
- Definitions are OKF markdown in Vyasa's data folder; mutable state is in Vyasa's SQLite index.
- Chakra, Samanvaya, Yojana, Kaala and the management apps are design references only. There is no Chakra login, package, database, or account dependency.
- The first release covers definitions, planning, and briefs. Code writes and deployments are later slices that require a separate approval and security decision.

# Alternatives considered

* **Integrate Chakra and run the workforce there.** Rejected: requires a Chakra login and a second source of truth, and contradicts local-first operation.
* **Keep Vyasa read-only and never define work.** Rejected: the owner wants Vyasa to carry the scope and the workforce, not only the index.
* **Build a separate workforce model beside workspace rules.** Rejected: two agent models would drift in roles, skills, approvals, and results.
* **Put everything in SQLite.** Rejected: definitions would stop being portable, reviewable text and would not match the existing rules and skills pattern.
* **Include code writes and deployments in the first release.** Rejected: it needs sandboxing, credentials, rollback, and a new security model before it is safe.

# Consequences

* The product scope grows from three phases to four; the vision, roadmap, baseline requirements, and acceptance criteria must say so.
* Workspace rules and the workforce share one crew, task, skill, approval and result model; migrating or generalising the rule schema needs care.
* New functional requirements cover scope and team definitions, the template catalogue, workflow instantiation, employee records, briefs, work records, and portfolio links.
* Definitions as OKF files and state in SQLite preserve local-first operation and human-readable review, at the cost of keeping two stores coherent.
* The first release stays read-only toward repositories, so it can reuse the existing terminal, plan, approval and untrusted-result machinery.
* A person can create an AI employee without an account, which keeps the feature usable offline but makes local file ownership and backup the only protection for the definitions.
