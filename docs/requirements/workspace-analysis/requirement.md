# Requirement: Workspace Analysis and Token Usage

- **Package:** `docs/requirements/workspace-analysis/`
- **Status:** Draft — owner answered the four planning questions on 2026-12-03; implemented by `be-agent-usage-index` and `ui-workspace-analysis`; FR ids not yet assigned (grill pending). Technology perspective deferred (backend cannot group usage by technology).
- **Roadmap phase:** P1
- **Owns:** (to assign in the grill: usage index, usage queries, analysis views)

## Knowledge References

To check with `knowledge-first` before the OpenSpec change: local storage, data ownership (usage is machine-local, never synchronized), cli-interface response conventions.

## Intent

Analysis today is a filtered project list. The owner wants analysis of the entire workspace, shown from several perspectives with tables and charts, including token usage of every coding agent per repository.

## Scope

- **Included:**
  - Read-only ingest of local agent logs: Claude Code (`~/.claude/projects/**/*.jsonl`), Codex (`~/.codex/sessions/**/*.jsonl`), OpenCode (`opencode.db`).
  - Session-level usage index in SQLite (new migration), refreshed incrementally by file mtime and size.
  - Estimated cost from a bundled pricing table, shown beside tokens. Accuracy is not required; label it "estimate". OpenCode's own cost is used when present.
  - Analysis page, workspace-wide, perspectives: Overview, By repo, By agent, By model, By time, By technology/workspace. Each has a table and a chart (MUI X Charts).
  - Repo drill-down: sessions and per-agent trend.
  - Filter control: a filter icon (with an expand arrow) at the top opens the same filters as the Workspaces page, with Save and Clear. Closed by default; active filters show as chips.
  - "Token usage" nav item opens the same view.
- **Excluded:**
  - Antigravity token data (no verified source; shown as "n/a").
  - Syncing usage to Google Sheets; per-message storage; background watcher.
- **Deferred:**
  - Antigravity reader, budget alerts, exports.

## Requirements (draft)

- Usage MUST be attributed to a project by matching session cwd to a known checkout path; unmatched sessions MUST appear under "Unmapped".
- Log files MUST be treated as untrusted input: parsed, never executed; malformed lines skipped and counted.
- Every view MUST show a last-refreshed time and a Refresh action.
- Filters MUST be saveable and clearable; the default view is the whole workspace.

## Constraints

Standard library and chosen dependencies first; the only new dependency is MUI X Charts (owner approved). Usage data is machine-local.

## Open Decisions

| Decision | Recommended direction |
|---|---|
| Where Save stores filters | Local UI settings, per machine |
| Pricing table location | `CLI/src/vyasa/data/pricing.json`, editable |
| Antigravity | Reader later, after inspecting its `conversations` format |

## Delivery

1. `be-agent-usage-index` — readers, migration `0014`, `usage.refresh|summary|query`, fixtures, pytest.
2. `ui-workspace-analysis` — Analysis and Token usage views, charts, collapsible filters with Save/Clear.
