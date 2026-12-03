---
type: Decision
title: "Agent Results Are Untrusted and Handed Back Through the Command Line"
description: A coding agent returns its judgement of a repository through Vyasa's command line, once per run, as bounded data labelled agent-made; nothing is written in the repository and nothing is marked human-verified.
tags: [adr, rules, agents, untrusted, security]
status: draft
generated: { by: claude/sonnet-5.5, at: 2026-12-03T00:00:00Z }
sources:
  - id: untrusted
    resource: /concepts/untrusted-content.md
    title: Untrusted Content
  - id: rules
    resource: /concepts/workspace-rules.md
    title: Workspace Rules
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

An agent reading a repository can be misled by that repository, and its answer is a judgement, not an observation. Asking it to write a report file would write into the repository.

# Decision

The agent reads its task and returns its answer by running Vyasa's own command line, identified only by a random run id. Each run accepts one answer; the answer is parsed as data with size and count limits, its text is sanitized, and it is stored with the rule version, agent and time. It is shown as produced by an agent, is never marked verified by a person, never changes a fact, and never becomes a pass when missing.

# Consequences

Repositories stay untouched; a misled agent can at worst submit a wrong advisory result, which a person can see and discard by running again; an unsubmitted run is visible as unfinished.

# Alternatives Considered

An agent-written file in the repository (writes into it, can be edited or deleted by accident) and trusting the answer as a fact (a repository could steer it) were rejected. See [Untrusted Content](../concepts/untrusted-content.md) and [Workspace Rules](../concepts/workspace-rules.md).
