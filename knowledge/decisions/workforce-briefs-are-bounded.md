---
type: Decision
title: "Workforce Briefs Are Bounded and Report What Was Cut"
description: A task brief is assembled from declared sources under fixed size caps, and the response names every source that was shortened or dropped.
tags: [adr, workforce, briefs, agents, context]
status: draft
generated: { by: opencode/big-pickle, at: 2026-12-09T00:00:00Z }
sources:
  - id: workforce
    resource: /concepts/local-workforce.md
    title: Local Project Workforce
  - id: untrusted
    resource: /concepts/untrusted-content.md
    title: Untrusted Content
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A useful task brief combines an employee, a task template, skills, knowledge files, OpenSpec context and the outputs of earlier steps. Any of those can be large or unbounded, and an agent context has a finite budget. Silently truncating hides that the worker was not given the whole input; sending everything can overflow the budget or carry noise.

# Decision

Assemble the brief from declared sources in a fixed order under a total cap and per-source caps. When a source must be shortened or dropped, keep a deterministic portion, record the source and the reason, and return the `cut` list with the brief. The brief is returned as text and is not written into a repository. Knowledge and OpenSpec files are read as bounded text and never executed.

# Consequences

The person and the agent can see what was omitted, so a truncated brief is honest rather than misleading. The caps make the brief predictable and safe to hand to a model. A source that is consistently cut signals that the definition or knowledge file should be split.

# Alternatives Considered

* **Send all context and let the agent truncate.** Rejected: the agent cannot know what it lost, and the budget may fail.
* **Silently cap each source.** Rejected: it hides omissions from the person and the agent.
* **Store the full brief in the index.** Rejected: the brief is derived, may contain repository text, and is cheap to rebuild; only its hash and cuts are retained.

See [Local Project Workforce](../concepts/local-workforce.md) and [Untrusted Content](../concepts/untrusted-content.md).
