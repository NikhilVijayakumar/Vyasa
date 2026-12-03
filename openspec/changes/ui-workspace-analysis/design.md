# Design

## Context

The window is one large component (`desktop.tsx`, ~440 lines) with page state, filter state and the project list. Backend calls go through an allowlist in `src/main/commands.ts` (`vyasa:search` validates and builds the payload). The backend serves `usage.refresh|summary|query` (capability `agent_usage`): groups by project, workspace, agent, model or day, with the `project.search` filters, dates, a 200 group limit and an `unmapped` group. See proposal.md.

## Goals / Non-Goals

**Goals:** a self-contained analysis module; one filter definition shared with the Workspaces page; table and chart from the same rows.

**Non-Goals:** technology perspective (needs backend `group_by technology`); per-agent split inside one chart series (the backend groups one dimension at a time); exports; background refresh.

## Decisions

- **New folder `renderer/analysis/`** (page, filter bar, perspective tab, chart wrapper, small pure helpers) instead of growing `desktop.tsx`; `desktop.tsx` only routes `technologies`/`tokens` stay and renders `<AnalysisPage />` for the Analysis entry and for Token usage.
- **Shared filter fields**: extract the field list of `filtersFor` into a `ProjectFilterFields` component used by Workspaces and by the analysis filter panel, so the two cannot drift. Alternative (copy) rejected: it is the duplication that makes the two screens disagree.
- **Shared validation**: factor the project-filter part of `search()` in `commands.ts` into one function used by `vyasa:search` and `usage:query`; `usage:query` adds `group_by`, `from`, `to`, `agent`. The origin value `local` maps to `['local','none']` as today.
- **Charts: `@mui/x-charts` v8** (matches the installed MUI 7; check the peer range at install). Bar for rankings and models, line for daily trend, pie for agent share. Alternative: inline SVG: more code to maintain, no tooltips or axes for free.
- **Tabs request on demand**: one `usage:query` per visible perspective, keyed by (perspective, filters, range); `usage:summary` for the tiles. Overview issues three small queries (day, project limited to the top 10 in the client, agent). Ceiling: the backend returns up to 200 groups, so By time over very long ranges is truncated; the range presets keep it small, and the table says "showing first 200".
- **Filter persistence**: `localStorage` key `vyasa.analysis.filters`, versioned JSON, wrapped in try/catch; Save with an empty set removes the key. Machine-local, never sent to the backend.
- **Filter control**: an `IconButton` (filter icon) with an expand chevron toggles a `Collapse` panel; active filters as `Chip`s with delete; `aria-expanded` and `aria-controls` set. Date presets as a `ToggleButtonGroup`, explicit dates as native `<input type="date">`.
- **Accessibility**: each chart is `aria-hidden` with the adjacent table as the accessible form; series use distinguishable colors from the theme palette and direct labels, not color alone.
- **Strings** go through the existing `t[...]` map in `src.tsx`.

## Risks / Trade-offs

- [`@mui/x-charts` peer or bundle size] → check install and `npm run build`; lazy-load the analysis module if the bundle grows noticeably.
- [A first refresh reads gigabytes of logs and blocks the UI] → the call is awaited with a progress indicator and cancel-free; measured at about 5 s on this machine's logs.
- [Chart and table drift] → both render from one row array produced by one helper.

## Open Questions

- Technology perspective: a backend `group_by technology` would be a separate change.
