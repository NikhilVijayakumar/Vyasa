---
type: Product
title: "Scope and Roadmap: Phase 4: Local Project Workforce"
description: What phase 4 includes, excludes, and delivers: local scopes, teams, workflows, AI employees, planning, and briefs.
tags: [product, roadmap, phases, workforce]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: parent
    resource: /product/scope-and-roadmap.md
    title: Scope and Roadmap
  - id: concept
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: decision
    resource: /decisions/local-workforce-phase.md
    title: A Local Workforce Layer Is Phase 4, Native to Vyasa
---

# Scope and Roadmap: Phase 4: Local Project Workforce

*Phase 4 of [Scope and Roadmap](/product/scope-and-roadmap.md).*

## 12.1 Objective

Add a local workforce layer that turns a project scope into a plan and a set of AI employees with defined roles, skills, and tasks, without a company login or an external service.

Phase 4 must operate offline. It may use indexed project facts and existing agent harnesses, but it must not require Chakra, Google Sheets, a cloud account, or a remote workforce service.

## 12.2 In Scope

### A. Scope and team definitions

- Define a scope with an objective, technologies, and the teams it needs.
- Define teams (divisions) per area of work, including development, deployment, game development, documentation, specification, knowledge, and quality.
- Define ordered stages and the output each stage produces.

### B. Reusable catalogue

- Role templates with level, goal, responsibility, default skills, and reporting level.
- Task templates with objective, instructions, input, output schema, acceptance criteria, skills, stage, kind, and allowed harness.
- Workflows as ordered task templates with dependencies and a workflow kind.
- Shared skills with instruction text and attached files.

### C. AI employees

- Create a local employee from a role in a team, with a name, goal, backstory, skills, knowledge paths, reporting line, and status.
- Validate reporting lines and refuse cycles.
- Retire an employee without deleting their recorded work.

### D. Planning

- Start a project from a workflow in a scope.
- Create one task per step, assign it to the employee for the role, and wire dependencies.
- Show the plan before it is created and require confirmation.

### E. Briefs

- Assemble a task brief from the employee, the task template, the skills, the OKF knowledge paths, the OpenSpec context, and the outputs of earlier steps.
- Bound the brief to the harness context and report what was cut.
- Hand the brief to an installed harness through the existing explicit terminal flow.

### F. Local records

- Record the project, tasks, dependencies, assignee, status, approvals, runs, outcomes, evidence, time, and tokens.
- Keep definitions as OKF markdown in Vyasa's data folder and mutable state in the local SQLite index.
- Keep every record local; export only through a separate explicit operation.

### G. Portfolio connection

- Link a scope to one or more indexed projects without taking ownership of project facts.
- Show coverage, progress, and missing evidence for a scope in the existing desktop interface.

## 12.3 Out of Scope

Phase 4 will not include:

- A Chakra login, Chakra package, Chakra database, or shared company master data.
- A required Google Sheets, cloud, or multi-device workforce service.
- Payroll, attendance, leave, or other employment records.
- Autonomous agent execution without a person confirming the plan and keeping the harness permission prompts visible.
- Code writes, documentation writes, or deployments in the first release; those need separate approval and a security model.
- Remote execution of agent tasks on another machine.

## 12.4 Completion Criteria

Phase 4 is complete when:

1. A person can define a scope with teams, stages, roles, task templates, workflows, skills, and employees entirely offline.
2. Every definition is readable as portable OKF markdown, and local state survives restart and migration.
3. Starting a workflow creates the planned tasks with assignees and dependencies only after confirmation.
4. A task brief includes the role, goal, backstory, skills, knowledge paths, specification context, and earlier outputs, within the harness bound.
5. An employee can be created, changed, and retired with reporting lines validated and history preserved.
6. Rules and workforce share one crew, task, skill, approval and result model.
7. No Chakra account, package, database, or network service is required for any of the above.
8. Tests cover definition validation, planning, brief assembly, local persistence, migration, and the offline boundary.
