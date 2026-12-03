# Architecture Decision: be-workspace-rules

Status: Proposed. Two durable decisions are recorded as knowledge decisions, not only here: `knowledge/decisions/rule-approval-is-bound-to-one-version.md` (approval is the hash of the exact rule, an edit withdraws it) and `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md` (the agent answers through the command line, once per run, as untrusted bounded data). The rest follows existing layering and adds no dependency.
