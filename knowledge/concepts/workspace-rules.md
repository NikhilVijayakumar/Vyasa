---
type: Concept
title: Workspace Rules
description: A workspace can define its own evaluation rules, judged for each repository by a coding agent following an approved workflow; the agent's answer is stored as an untrusted, agent-made result.
tags: [rules, analysis, agents, workflow, approval]
status: draft
generated: { by: claude/sonnet-5.5, at: 2026-12-03T00:00:00Z }
---

# Workspace Rules

Some questions about a repository cannot be answered from indexed facts: is the documentation accurate, does the code follow the team's conventions, is the security posture acceptable. A **workspace rule** records such a question for one workspace: a title, a severity, which technologies or languages it applies to, and a **crew**. The crew is a few agent personas, each with a role, a goal and a backstory, and an ordered workflow of tasks, each with a title, a description and the persona who performs it. A task can use **skills**: reusable instructions with attached files (configuration, YAML, JSON, scripts) that the agent reads as text, for example a design-system or architecture check; Vyasa never runs anything from a skill, and a rule's version includes its skills so approval covers what the agent will be told. Tasks run one after another, never in parallel, and one persona may perform several tasks. A rule is judged only for repositories it applies to; in a repository with several components, the agent first maps each component separately and applies the rule to the ones that match.

A rule is written by a person, or drafted by a coding agent at the person's request. Either way it starts as a draft and has no effect until the person has **approved** exactly what they saw. Approval belongs to one version of the rule: any change to the rule or its workflow withdraws the approval, and the person approves again.

Once approved, the person chooses the repositories and the agent. Vyasa first shows how many repositories and rules the run covers and which agent will read them, and starts only after the person confirms. A run covers one repository at a time and can be cancelled.

The agent works inside the repository folder and hands its answer back through Vyasa's command line, so nothing is written in the repository. The answer is a verdict (`pass`, `fail` or `unknown`), an optional score, and findings with evidence. It is **agent-made and untrusted**: bounded, validated, tied to one run, shown as produced by an agent and never marked as verified by a person. A result is **stale** once the repository has seen later activity.

Rules, approvals, runs and results are local to this machine, stored in Vyasa's own data folder and index, and are never written into a workspace or a repository. See [Untrusted Content](untrusted-content.md), [Explicit Operations](explicit-operations.md), [Field Ownership](field-ownership.md), [Repository Analysis Facts](repository-analysis-facts.md) and [Freshness and Staleness](freshness-and-staleness.md).
