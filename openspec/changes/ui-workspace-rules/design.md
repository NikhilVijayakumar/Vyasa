# Design

## Context

The workspace page (`desktop.tsx`) already holds per-workspace settings (name, activity window); the Analysis area has Health, Activity and other tabs fed by `analysis.repos`; the Work page runs agent terminals through `terminal:*` channels with a fixed agent list. Built-in rules are evaluated in `analysis/health.ts`. See proposal.md for motivation and `be-workspace-rules` for the contract.

## Goals / Non-Goals

**Goals:** a rules panel, workflow view with approval, confirmed runs with a queue, labelled results; reuse the terminal and the dashboard rollups.
**Non-Goals:** backend changes, headless agents, moving built-in rules, editing rules outside the app.

## Decisions

- **Rules panel on the workspace page** (rules belong to one workspace); runs and results get a **Rules tab** in Analysis. Alternative (a new top-level page) rejected: more navigation for one workspace-scoped concept.
- **Workflow view is a vertical step list drawn with MUI cards and connector arrows** (no graph library); steps are ordered and linear by contract, so a graph library would add weight for no gain. Each card shows task and skill; the editor beside it edits the same state.
- **Approve sends the hash the editor loaded** (`rule.approve`); a mismatch reloads the rule, so the owner never approves text they did not see.
- **Plan dialog is the consent step**: it calls `rule.run.plan`, shows its numbers and the agent, and calls `rule.run.start` only on Confirm.
- **Queue driver in the renderer**: after start, the Rules tab calls `rule.run.next`, opens the repository's checkout in a terminal with the chosen agent through `terminal:start`, and types the single fixed line telling the agent to run `vyasa rule task <run>` and `vyasa rule submit <run>` (launcher path from `vyasa:backend-info`); when the run is `submitted` or `cancelled` it closes that session and asks for the next. The agent's permission prompts stay visible.
- **Results in the Health tab**: workspace-rule results are mapped to the same pass/fail/unknown rollup as built-in rules, with an `agent-made` chip; stale and outdated results count as unknown in the score and are labelled.
- **IPC**: one channel per action in `commands.ts` (validated payloads), allow-listed in `preload.ts`; no free-form action names.

## Risks / Trade-offs

- A typed line depends on the agent accepting input right after start: the typed line is only sent once the terminal shows output, and the owner can retype it.
- Closing the app mid-queue leaves a `running` run: the tab offers Cancel on return.
- A long queue holds a terminal open: one repository at a time by contract.
