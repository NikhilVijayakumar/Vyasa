# Design

## Context

`desktop.tsx` holds the pages; the usage analysis (`analysis/AnalysisPage.tsx`) has its own header, filter panel and tabs, and Technologies and Spec-driven reuse the project list (`browser`). The backend serves `analysis.repos`: one fact row per repository (state, activity mark, workspace, provider, host, organization, counts and count status, languages, technologies, nine three-valued markers, git times and status). See proposal.md.

## Goals / Non-Goals

**Goals:** every chart, table and drill-down comes from one row array; rules and aggregations are pure and unit-tested; one filter panel for all tabs.

**Non-Goals:** user-defined rules (later change), usage by technology, server-side aggregation.

## Decisions

- **Shell and tabs**: `analysis/AnalysisShell.tsx` owns the filter state (existing panel and saved key), loads rows, and renders the tab. Tabs: Overview, Health, Technology, Origin, Practices, Activity, Workspace, Usage. `AnalysisPage` becomes `UsageTab` taking the filters as props. One nav item `analysis`; `technologies`, `spec`, `usage` pages and the `browser` block are deleted.
- **Rows**: `analysis:repos` (main process: validated project filters via the shared `projectFilters`, `limit` 500, `cursor`). The renderer pages until `has_more` is false, capped at 20 pages (10,000 repositories) with a visible "showing first N" note. Rows are reloaded when filters change or after a scan.
- **`health.ts`** (pure): `RULES` (id, title, severity, action text, `applies(row)`, `check(row, params) -> pass | fail | unknown`), `evaluate(row, params)`, `score(results)`, `summarize(rows, params)`. Params: idle days 90, inactive-recent days 30, an injected `now` for tests.

  | Rule | Severity | Applies when | Fails when | Unknown when |
  |---|---|---|---|---|
  | empty repository | action | active checkout | complete count, code 0 and documentation 0 | counts not complete |
  | checkout unavailable | action | always | state is missing or inaccessible | never |
  | identity to review | action | always | open review candidate | never |
  | scan incomplete | action | active checkout | count status partial or failed | status unknown |
  | code without documentation | attention | code > 0 | documentation 0 | counts not complete |
  | no README | attention | active checkout | `readme` false | `readme` null |
  | code without tests | attention | code > 0 | `tests` false | `tests` null |
  | no agent instructions | attention | active checkout | `agent_instructions` false | null |
  | local only | attention | active checkout | provider none | never |
  | marked active but idle | attention | mark active | last activity older than idle days | git status not observed |
  | marked inactive but recent | attention | mark inactive | last activity within 30 days | git status not observed |
  | activity unmarked | attention | active checkout | mark unknown | never |
  | documentation only | info | counts complete | code 0 and documentation > 0 | counts not complete |
  | no OpenSpec | info | active checkout | `openspec_directory` false | null |
  | no knowledge bundle | info | active checkout | `knowledge` false | null |

  Health = passed / (passed + failed) over known, applicable action and attention rules; no known rules gives no score (shown as "n/a"). Info rules are adoption signals and do not lower health. "Last activity" is the last commit time when present, else the last activity time.
- **`aggregate.ts`** (pure): `groupBy(rows, key)` for technology, language, provider, host, organization and workspace (a row appears under each of its technologies or languages; repositories with none go under "none detected"); `practices(rows)`; `activityMatrix(rows, now)`; `adoption(rows, marker)`. Each group keeps its row ids so a chart bar and a table row open the same list.
- **Drill-down**: a `DrillList` below the tab (title, count, close) listing rows with name, workspace, activity, health and the failing rules; selection state is `{title, ids}`. Alternative (dialog) rejected: lists can be long and the user wants to keep the chart in view.
- **Charts** with `@mui/x-charts` (already installed); each chart is `aria-hidden` and its table is the accessible form; bars are clickable through the table rows and chart `onItemClick`.
- **Rescan banner**: counts active rows with `git_status` unknown and rows with `markers.knowledge` null; the Scan action opens the existing scan dialog through a prop from `Desktop`.
- **Strings** through the existing `t[...]` map.

## Risks / Trade-offs

- [Many repositories] → rows are flat and small; one page is 500; aggregation is linear.
- [Rule wording drifts from the facts] → rules and their tests live together; the table above is the contract.
- [Replacing three nav entries surprises] → release note in the usage guide.

## Migration Plan

UI only; no stored data changes. The saved-filter key is unchanged.

## Open Questions

- Idle and recent day limits are fixed (90 and 30); per-workspace overrides arrive with workspace rules.
