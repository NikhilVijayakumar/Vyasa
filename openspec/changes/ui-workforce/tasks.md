# Implementation Tasks: ui-workforce

- **OpenSpec Change ID:** `ui-workforce`
- **Status:** Implemented (UI/node_modules absent; typecheck/build/npm test unverified here)

## 1. Main-Process IPC Bridge
- [x] 1.1 Add `vyasa:workforce-*` IPC command definitions to `UI/src/main/commands.ts`.
- [x] 1.2 Add unit tests for `vyasa:workforce-*` command validation in `UI/tests/commands.test.cjs`.

## 2. Renderer Workforce (Riddhi) Views
- [x] 2.1 Add `nav.workforce` localization strings in `UI/src/renderer/src.tsx`.
- [x] 2.2 Implement `UI/src/renderer/workforce/WorkforcePanel.tsx` (Overview/Portfolio, AI Employees, Projects/Sprints/Runs, Chakra Bundle/Sync).
- [x] 2.3 Wire `Workforce` tab into `UI/src/renderer/desktop.tsx`.

## 3. Verification
- [ ] 3.1 Run `npm run typecheck`, `npm run build`, and `npm test` from `UI/` (blocked: `UI/node_modules` not installed in this environment).
- [x] 3.2 Run `openspec validate ui-workforce --strict`.
