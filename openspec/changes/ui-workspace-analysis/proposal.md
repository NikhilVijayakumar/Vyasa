# Proposal

## Why

The Analysis section only offers a filtered project list, and "Token usage" says there is no data. The backend change `be-agent-usage-index` now serves token usage and estimated cost for every coding agent and repository, so the desktop can finally show analysis of the whole workspace, from several angles, with tables and charts.

## What Changes

- The Analysis area becomes a workspace-wide view with tabs: **Overview** (totals, daily trend, top repositories), **By repo**, **By agent**, **By model**, **By time**, **By workspace**. Each tab is a table plus a chart. Clicking a repository shows its agents, models and daily trend.
- "Token usage" in the navigation opens the same view. A **Refresh usage** button reads the agent logs through the backend; the last refresh time and the "cost is an estimate" note are always visible.
- Filtering is not a permanent form: a **filter icon with an expand arrow** at the top opens the same filters as the Workspaces page (workspace, search text, technology, activity, origin, source code, documentation) with **Save** and **Clear**. Closed by default; active filters show as chips. Save keeps the set on this machine and applies it when the page opens.
- Three new main-process commands (`usage:refresh`, `usage:summary`, `usage:query`) with the same input checking as `vyasa:search`.
- New dependency: `@mui/x-charts` (owner approved).
- Not included: a technology perspective (the backend cannot group usage by technology; deferred), Antigravity (reports no data), exports, a background watcher.

## Capabilities

### New Capabilities
- `workspace-usage-analysis`: workspace-wide analysis of agent token usage and estimated cost by repository, agent, model, time and workspace, with collapsible saved filters.

### Modified Capabilities

## Impact

- `UI/src/main/commands.ts` (new commands, shared project-filter validation), `UI/src/renderer/` (new analysis module, `desktop.tsx` navigation and filter fields), `UI/package.json` (`@mui/x-charts`), UI tests.
- Depends on `be-agent-usage-index` (capability `agent_usage`). With an older backend the page explains that usage is unavailable.
- Requirement package: `docs/requirements/workspace-analysis/requirement.md`.
