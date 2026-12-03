## 1. Prerequisites

- [ ] 1.1 Implement `be-project-checkouts-action` (the folder of a project's checkouts) and confirm the open questions in the proposal with the owner (agent program names, quit behavior, settings location, plain shell tab).
- [x] 1.2 Add `node-pty` and the xterm packages; rebuild `node-pty` for the pinned Electron; confirm it loads in the built app and in `npm run pack`.

## 2. Terminal service

- [x] 2.1 `terminal/pty.ts` and `terminal/agents.ts`: the fixed agent table (no arguments), `findProgram`, `cleanEnv`, bounded input and size, tabs, tree kill; unit tests with an injected spawn function (unknown agent, not installed, no arguments passed, `.cmd` through ComSpec, bounded input, exit reporting, a second start opens a second tab).
- [x] 2.2 `terminal/folder.ts`: resolve a checkout folder through the backend and refuse a missing folder; tests with a stub backend.
- [x] 2.3 IPC channels and preload allowlist for the terminal; the renderer cannot send a program, argument or folder.

## 3. Managed processes

- [x] 3.1 `terminal/processes.ts`: registry in `userData/processes.json` (add, edit, remove, missing file), start, stop (tree), restart, status events; tests with an injected spawn function and a temporary settings folder.
- [x] 3.2 IPC channels and preload allowlist for processes; quit confirmation with running programs.

## 4. Interface

- [x] 4.1 `TerminalDock` and `TermView`: tabs, start bar for the selected project (agent, and checkout when several), exit code, close, remembered height.
- [x] 4.2 `Apps` screen (cards): add, edit and remove programs with name, folder and executable; status chips; Start, Stop, Restart.
- [ ] 4.3 Register the owner's four programs by hand through the screen and start each once (ComfyUI launcher, audio.cpp server, the two run-ui.cmd launchers); record what happened.

## 5. Verification

- [ ] 5.1 A real-Electron journey: select a project, start an agent stand-in (a program on PATH that echoes), see output, close the tab; register and stop a program that starts a child.
- [ ] 5.2 `npm test`, `npm run build`, `npm run pack` pass; `openspec validate ui-agent-terminal --strict`; neat-freak closeout and archive.
