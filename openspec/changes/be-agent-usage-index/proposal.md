# Change Proposal: be-agent-usage-index

- **Change ID:** `be-agent-usage-index` — branch `feature/workspace-analysis-token-usage` (roadmap phase P1)
- **Requirement package:** `docs/requirements/workspace-analysis/requirement.md` (draft; grill pending, recommendations used)

## Why

The desktop Analysis page needs token usage of every coding agent for every repository. Claude Code, Codex and OpenCode already log it locally; Vyasa reads none of it. Without a backend index there is nothing for the UI to chart.

## What Changes

- **agent-usage-index** (new capability): refresh and query token usage and estimated cost, grouped by project, workspace, agent, model or day.
- Migration `0014`: tables `usage_facts` (session × day × model) and `usage_sources` (per-file ingest state).
- Readers for Claude Code (`~/.claude/projects/**/*.jsonl`), Codex (`~/.codex/sessions/**/*.jsonl`) and OpenCode (`opencode.db`, opened read-only).
- Bundled `data/pricing.json` for estimated cost. Capability `agent_usage`.
- Excluded: Antigravity (no verified token source; reported as no data), Google Sheets sync, UI (change `ui-workspace-analysis`), background watching.

## Knowledge References

- `knowledge/concepts/agent-token-usage.md` (new)
- `knowledge/concepts/untrusted-content.md`, `field-ownership.md`, `local-first.md`, `explicit-operations.md`

## Risks

- Log formats belong to other tools and can change: readers skip what they cannot parse and report skipped counts and per-agent status.
- Large logs: refresh is incremental (file size and mtime) and bounded; first run may be slow.
- Paths in logs reveal local folders: stay machine-local, returned only for indexed checkouts.

## Open Questions

- Antigravity log format: deferred.
- Project filters on `usage.query` reuse the `project.search` filter fields; usage with no project (unmapped) is excluded whenever a project filter is present. Assumed; confirm in the grill.
