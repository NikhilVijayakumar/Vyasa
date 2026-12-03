## 1. Layout

- [x] 1.1 Navigation with the Analysis sub-menu (Workspaces, Work, Analysis > Technologies / Spec-driven / Token usage, Settings). Not done: splitting `desktop.tsx` into separate screen files (it is still one file); `terminal.tsx` is separate.
- [x] 1.2 Workspaces screen: list with status and project count, Add, Rename, Scan, empty state.
- [x] 1.3 Work is the labelled terminal room; the agent bar is on the selected project in Workspaces; Apps starts apps; any new session moves to Work.
- [x] 1.4 Analysis: Technologies, Spec-driven (marker filter), Token usage (not available).

## 2. Verification

- [ ] 2.1 `npm run typecheck`, `npm test`, `npm run build`; run the app and walk every entry.
- [ ] 2.2 `openspec validate ui-workspace-first-layout --strict`; neat-freak closeout and archive.
