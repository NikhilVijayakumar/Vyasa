# Proposal

## Why

First use of the dashboard on the real index (64 repositories) showed four problems: "Activity not marked" fails for every repository and is not explained; the Health tab is hard to follow because only the numbers are clickable and a listed repository does not say why; Technology lists libraries (pydantic, vite, pytest) instead of the stack a person means (Electron, FastAPI, Godot, Python); and testing and UI practices are too coarse (no end-to-end tests, no mockups).

## What Changes

- **Activity** becomes a decision, not a failure: the rule is renamed "Active or inactive not decided", is an info rule that does not lower health, explains itself, and the Activity tab offers a **suggested mark** per repository (active when committed in the last 30 days, inactive after 180, otherwise no suggestion) with **Mark active / Mark inactive** per repository and **Apply suggestions** for all.
- **Health rows are fully clickable** (the whole row opens the failing repositories; unknown has its own control), and every repository in a drill-down shows **why** it is listed (an evidence sentence per rule, for example "last git activity 214 days ago").
- **Technology becomes Stack**: the default view groups by framework or engine, falling back to the main language; separate views for libraries and tools and for languages; each group says whether it is a framework, an engine, a library or a language, with a short "how this is detected" note.
- **Practices** gain **E2E tests** and **UI mockups** (mockups apply only to repositories with a UI, others are not applicable); Health gains the rules "no end-to-end tests" and "UI without mockups" (info).
- Overview tiles explain themselves with a hint.
- Not included: backend detection (change `be-stack-and-practice-detection`), workspace rules.

## Capabilities

### New Capabilities

### Modified Capabilities
- `analysis-dashboard`: the activity decision, evidence in lists, fully clickable rows, the stack view and the extra practices change the dashboard requirements.

## Impact

- `UI/src/renderer/analysis/` (`health.ts` rules and evidence, `aggregate.ts` stack grouping, `tabs.tsx`, `drill.tsx`), `src.tsx` strings, tests, `docs/usage.md`.
- Depends on `be-stack-and-practice-detection` for the stack categories, `primary_language`, `e2e_tests` and `ui_mockups`; with an older backend the new columns read unknown and the stack view falls back to languages.
- The activity marks are written through the existing `project.set_activity` command (no new command).
