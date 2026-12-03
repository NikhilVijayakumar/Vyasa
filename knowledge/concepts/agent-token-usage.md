---
type: Concept
title: Agent Token Usage
description: Token counts and cost that coding agents record locally, attributed to a repository by working folder; machine-local and approximate.
tags: [usage, agents, tokens, cost, local]
status: draft
generated: { by: claude/sonnet-5.5, at: 2026-12-03T00:00:00Z }
---

# Agent Token Usage

Coding agents write local session logs that record how many tokens each model call used. Vyasa reads those logs, never the repository, and attributes usage to a project by matching the session's working folder to an indexed checkout folder (the longest matching folder wins). Usage that matches no checkout is reported as unmapped, not dropped, so totals stay complete.

Counts are normalized to one meaning: input excludes cached input; cache read and cache write are separate; output includes reasoning. A model call counted twice by an agent's log is counted once. An agent whose log carries no readable token data reports no data, not zero.

Cost is an estimate: a cost the agent recorded is used as given; otherwise tokens are priced from an editable table, and a model missing from the table has tokens but no cost. Estimates are labeled and never presented as billing.

Usage is machine-local: it is derived from this machine's logs, is not part of a project profile, and is never synchronized. Logs are untrusted input: parsed as data, malformed records skipped and counted, never executed. See [Untrusted Content](untrusted-content.md) and [Field Ownership](field-ownership.md).
