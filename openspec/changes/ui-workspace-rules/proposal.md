# Proposal

## Why

The backend change `be-workspace-rules` lets a workspace carry rules judged by agents, but the owner has no screen to describe a rule, see and approve its workflow, run it, or read the results. Without that the feature cannot be used, and approval and consent must be visible to mean anything.

## What Changes

- **Rules panel on the workspace page**: the workspace's rules with status (draft, approved), severity and last-run summary; **New rule with an agent** (describe it, pick an agent, an in-app terminal opens and the drafted rule appears as a draft); **Edit** and **Delete**.
- **Workflow view**: a rule opens as a step graph (ordered steps, each with its task and skill) beside an editor for title, severity, filter and steps; **Approve** is shown with the version being approved and is disabled for an invalid rule; an edit shows the rule as draft again.
- **Run**: choose rule(s), repositories (whole workspace or the current filter) and agent; a **plan summary** (repositories × rules, agent, skipped as fresh, a note that repository content is read by that agent) must be confirmed; the run queue shows progress, the repository now in the terminal, **Cancel**.
- **Results**: a Rules tab in Analysis lists runs and findings; the Health tab shows workspace rules next to the built-in ones, with `agent-made`, `stale`, `outdated` and `unknown` labelled and never shown as a pass.
- Not included: backend work, running agents without the terminal, moving built-in rules to the backend.

## Capabilities

### New Capabilities
- `workspace-rules-ui`: managing, approving, running and reading workspace rules.

### Modified Capabilities

## Impact

- `UI/src/renderer/` (workspace page in `desktop.tsx`, new `rules/` folder, `analysis/` Health and a Rules tab), `UI/src/main/commands.ts` and `preload.ts` (`vyasa:rule-*` channels), the terminal bridge (`terminal:start`, typing one fixed line), `src.tsx` strings, tests, `docs/usage.md`.
- Depends on `be-workspace-rules`. With a backend lacking `workspace_rules` the panel is hidden.
