---
type: Concept
title: "Local Project Workforce"
description: Scopes, teams, workflows and AI employees are defined locally in Vyasa, and the rules engine is generalised to plan and brief their work; execution stays explicit and evidence-backed.
tags: [workforce, scope, team, workflow, employees, agents, local-first]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
---

# Local Project Workforce

A local project workforce lets a person describe how a kind of project is delivered, who does each part of the work, and what each worker needs to know, without signing in to a company service or requiring a network. It sits beside the project index: the index says what projects exist and what is known about them; the workforce says what work a chosen project needs and which AI employee is responsible for each part.

The model is inspired by Chakra and Samanvaya, but it is native to Vyasa. Chakra is a reference for the shape of the model, never a runtime dependency, login, or second source of truth.

## Scope

A **scope** is one unit of intended work inside a workspace. It names an objective, the technologies involved, and the teams the work needs. A scope is not a repository and does not change one. It may point at one or more indexed projects, but the index remains the owner of project facts.

## Teams and divisions

A **team** (also called a **division**) is a durable group inside a scope, one per area of work. Typical areas are development (Electron, Python), deployment (Azure), game development (Godot), documentation, specification (OpenSpec), knowledge (OKF), and quality. A team owns its own roles, employees and workflow steps; shared roles may work across teams.

## Stages

A **stage** is an ordered phase of delivery, such as discover, specify, design, implement, verify, release, document, or capture knowledge. Stages give a workflow its order and make progress visible without prescribing a calendar.

## Roles and task templates

A **role template** is a reusable role: a name, a level, a goal, a responsibility, default skills, and the level it reports to. A **task template** is a reusable atomic task: an objective, instructions, the input it needs, the output it must produce, acceptance criteria, the skills it uses, the stage it belongs to, and its kind (work, review, quality check, audit, fix, documentation, deployment). Templates are shared across projects of the same kind so a new scope does not start from blank text.

## Workflows

A **workflow** is an ordered list of task templates with explicit dependencies. It is the unit a project starts from: one workflow describes one way of delivering a kind of work. A workflow has a kind too, because an evaluation workflow and a delivery workflow are not the same thing.

## AI employees

An **AI employee** is a local record that instantiates a role in a team. It has a name, a goal, a backstory, the skills it uses, the knowledge paths it reads, the employee it reports to, and a status. It is not a person who signs in, and it has no password, e-mail, remote identity, payroll record, or attendance calendar. Its work is recorded locally like any other agent run.

## Skills and knowledge

A **skill** is reusable instruction text with optional attached files, already kept by Vyasa as workspace content. Skills are shared by task templates and employees. Knowledge paths point at the OKF bundle or a project's own documentation; they are read as context, never executed. OpenSpec supplies the specification lifecycle that specification tasks follow, and OKF supplies the durable knowledge that capture tasks update.

## Project and task state

A **project** is an instantiation of a workflow in a scope. Starting it creates one task per workflow step, assigns each task to the employee for its role, and wires the dependencies. A **task** carries a status, an assignee, its dependencies, an assembled brief, and the evidence it produced. A **run** is one harness session for a task, with the harness, start and end, tokens, outcome, and output reference.

## Portfolio

A **portfolio** is a read-only view over one scope. It joins the scope's project links to the index, counts active and retired employees, shows which roles have no active employee, reports which workflows are still approved, counts tasks by status, and lists finished tasks that carry no evidence. It is computed when read, not stored: the definitions and the index remain the owners of their facts, and a missing linked project or an uncovered role is reported as a gap rather than hidden. The portfolio never rescans a project; it reports the index freshness that the index already states.

## Local-only boundary

The workforce is local by design:

- No Chakra login, package, database, or account is required.
- No Google Sheets or company master data is required.
- Definitions are OKF markdown in Vyasa's own data folder; mutable state is in Vyasa's SQLite index.
- Employees and work records never leave the machine through this layer unless a separate, explicit integration is designed and approved.
- Chakra compatibility, if it exists, is an optional import or export of a versioned bundle, never a runtime dependency.

This mirrors [Local-First Operation](local-first.md) and [Field Ownership](field-ownership.md): each field has one owner, and the workforce layer owns only its own definitions and local state.

## Execution and evidence

The first release defines, plans, and briefs work. An employee task is handed to an installed agent harness through the same explicit terminal flow Vyasa already uses: Vyasa does not start an agent headless, the person's permission prompts stay visible, and the agent hands its answer back through the command line. Agent output is untrusted, bounded, and stored as agent-made. Code writes and deployments are later, separately approved slices with their own security model.

## Relationship to workspace rules

[Workspace Rules](workspace-rules.md) already model a crew of agent personas, ordered tasks, skills, approval, plans, runs, and untrusted results. The workforce model generalises that engine rather than duplicating it: a rule is a workflow of kind `evaluate`, its personas become employees when a scope instantiates them, and skills remain shared. One engine, one approval model, one result store.
