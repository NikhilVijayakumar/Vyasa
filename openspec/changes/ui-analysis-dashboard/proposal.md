# Proposal

## Why

The Analysis area shows only agent usage; "Technologies" and "Spec-driven" are plain project lists. A person cannot see, across the whole workspace, which repositories are empty, undocumented, idle, unmarked or local-only, nor compare technologies, origins and practices. The backend now serves one fact row per repository (`analysis.repos`, change `be-repo-analysis-facts`), so the desktop can show a dashboard and detailed analyses from the same rows, with every number leading to the repositories behind it.

## What Changes

- One **Analysis** entry in the navigation with tabs **Overview** (dashboard), **Health**, **Technology**, **Origin**, **Practices**, **Activity**, **Workspace** and **Usage**. The separate "Usage analysis", "Technologies" and "Spec-driven" entries and pages are removed; the existing usage view becomes the Usage tab.
- **Health**: deterministic rules over the fact rows (empty repository, unavailable checkout, identity to review, incomplete scan, code without documentation, no README, no tests, no agent instructions, local only, marked active but idle, marked inactive but recently active, unmarked activity, documentation only, no OpenSpec, no knowledge bundle). Each rule gives pass, fail, unknown or not applicable per repository, with a severity and the action it asks for, and a per-repository health score.
- **Drill-down everywhere**: every dashboard number and chart bar opens the list of repositories behind it, with the facts that explain why.
- **One filter panel** at the top of the area (the collapsible, saved one already built for usage) applies to every tab, server side.
- A **rescan banner** when git activity or the knowledge marker is unknown for repositories scanned before the backend update, with a Scan action.
- New IPC channel `analysis:repos` (validated in the main process); the renderer pages through all rows.
- Not included: workspace rules and agent workflows (later changes), usage grouped by technology, exports.

## Capabilities

### New Capabilities
- `analysis-dashboard`: the workspace-wide Overview dashboard and the Health, Technology, Origin, Practices, Activity and Workspace analyses over repository facts, with drill-down, shared saved filters and a rescan hint.

### Modified Capabilities

## Impact

- `UI/src/main/commands.ts`, `preload.ts` (`analysis:repos`), `UI/src/renderer/` (new analysis shell, tabs and pure modules `health.ts` and `aggregate.ts`; `desktop.tsx` navigation; the usage view loses its own filter panel), UI tests and `package.json` test script.
- Depends on `be-repo-analysis-facts` (capability `repo_analysis`). With an older backend the dashboard tabs explain that the backend must be updated; the Usage tab keeps working when `agent_usage` exists.
- The usage requirements of `ui-workspace-analysis` stay; only the filter panel moves from the usage view to the shared shell.
- Requirement package: `docs/requirements/repo-analysis/requirement.md`.
