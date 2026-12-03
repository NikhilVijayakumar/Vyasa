# Tasks

## 1. IPC and state

- [x] 1.1 Channels `vyasa:rule-*` (list, get, save, delete, approve, author, plan, start, next, cancel, runs, results) in `commands.ts` with validated payloads, allow-listed in `preload.ts`; unit tests for validation.
- [x] 1.2 Capability `workspace_rules` gating the panel and tab; rules state and loading in the renderer.

## 2. Rules panel and workflow view

- [x] 2.1 Rules panel on the workspace page: list, status, New, Edit, Delete.
- [x] 2.2 Workflow view (step cards) with editor, validation messages, Approve with the loaded hash, draft-after-edit state; logic tests of the editor checks and the dashboard rollup (`tests/rules-model.test.cjs`); no component tests: the project has no React test setup.
- [x] 2.3 Draft with an agent: description dialog, installed agents, author terminal, draft appears; disabled states.

## 3. Runs and results

- [x] 3.1 Plan dialog and confirmation; no run without Confirm.
- [x] 3.2 Rules tab: queue driver (next run, terminal with the fixed line, close on submitted or cancelled), progress, Cancel, recovery of a leftover running run.
- [x] 3.3 Results: runs list and findings; workspace-rule rows in the Health tab with agent-made, stale, outdated and unknown labels.
- [ ] 3.4 Strings are English (the app has only English). Keyboard and focus checks of the dialogs and workflow cards are still to do in a running app.

- [x] 3.5 Workspace brief (focus, what to look at and why, agents needed) saved through `vyasa:workspace-profile`, agents preselected in the draft and run dialogs; an agent terminal at the workspace folder (`terminal:start-workspace`, folder checked against the backend's roots) with the optional one-line briefing; tests for the payload, `startIn` and the briefing line.

- [x] 3.6 One section for the brief and the rules on the workspace page; a Scan and verify action on each approved rule; Analysis detail view (brief, rules with workflows, coverage, findings, runs); logic test of the coverage math.

- [x] 3.7 Rule detail screen (applies to, agents with role, goal and backstory, tasks with title, description and agent, workflow beside the form), a leaner rule list, applicability in the plan line and in the dashboard rollup; tests for the editor checks, persona ids and the rollup.

- [x] 3.8 Skipped results shown, kept out of coverage and not applicable in the dashboard; tests.

- [x] 3.9 Skills: list, skill screen (title, description, instructions, files), picker per task, chips in the workflow, a note when a changed skill returns rules to draft; the sequential note; tests for the payloads and the skill checks.

## 4. Verification and closeout

- [ ] 4.1 UI tests and typecheck pass (done); end-to-end test of draft, approve, plan, confirm, submit and a screenshot of the workflow view are NOT done: the e2e harness needs the rebuilt backend executable, which cannot be built here (AdharaSutra package missing).
- [x] 4.2 `docs/usage.md` section 6b; `openspec validate ui-workspace-rules --strict`; archive after merge to `develop`.
