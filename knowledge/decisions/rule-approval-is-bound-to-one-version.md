---
type: Decision
title: "Rule Approval Is Bound to One Version"
description: A workspace rule runs only after a person approves it, and the approval belongs to the exact text approved; any edit withdraws it.
tags: [adr, rules, approval, agents]
status: draft
generated: { by: claude/sonnet-5.5, at: 2026-12-03T00:00:00Z }
sources:
  - id: rules
    resource: /concepts/workspace-rules.md
    title: Workspace Rules
  - id: own
    resource: /concepts/field-ownership.md
    title: Field Ownership
---

# Status

Proposed (draft). It becomes stable when reviewed and accepted.

# Context

A rule tells an agent what to read and judge in many repositories. The person must have seen the rule they are sending an agent to follow, and an agent or an editor may change a rule file later.

# Decision

Approval is the hash of the rule file at the time the person approved it. A rule counts as approved only while its current hash equals the approved one, and approving requires the hash the person saw. Any change, by any means, makes the rule a draft again. Approvals are local and are never synchronized.

# Consequences

Nothing needs to track "edited since approval"; an agent-drafted rule is never approved on its own; a person always re-reads a changed rule before it runs. Approving again after a trivial edit is the price.

# Alternatives Considered

A status flag inside the rule file (can be left set after a text change) and approval of a rule id (approves text the person never saw) were rejected. See [Workspace Rules](../concepts/workspace-rules.md).
