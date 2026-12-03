# Tasks

## 1. IPC and state

- [ ] 1.1 Channels `vyasa:rule-*` (list, get, save, delete, approve, author, plan, start, next, cancel, runs, results) in `commands.ts` with validated payloads, allow-listed in `preload.ts`; unit tests for validation.
- [ ] 1.2 Capability `workspace_rules` gating the panel and tab; rules state and loading in the renderer.

## 2. Rules panel and workflow view

- [ ] 2.1 Rules panel on the workspace page: list, status, New, Edit, Delete.
- [ ] 2.2 Workflow view (step cards) with editor, validation messages, Approve with the loaded hash, draft-after-edit state; component tests.
- [ ] 2.3 Draft with an agent: description dialog, installed agents, author terminal, draft appears; disabled states.

## 3. Runs and results

- [ ] 3.1 Plan dialog and confirmation; no run without Confirm.
- [ ] 3.2 Rules tab: queue driver (next run, terminal with the fixed line, close on submitted or cancelled), progress, Cancel, recovery of a leftover running run.
- [ ] 3.3 Results: runs list and findings; workspace-rule rows in the Health tab with agent-made, stale, outdated and unknown labels.
- [ ] 3.4 English and Spanish strings, keyboard and focus checks for the dialogs and workflow cards.

## 4. Verification and closeout

- [ ] 4.1 UI tests and typecheck pass; end-to-end test of draft, approve, plan, confirm, submit with a fake backend; screenshot or mockup of the workflow view.
- [ ] 4.2 `docs/usage.md` section; `openspec validate ui-workspace-rules --strict`; archive after merge to `develop`.
