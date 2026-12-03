## Context

Reference: `ChitraKathaSutra/ui/src/main/terminal` (`pty.ts`: a fixed launcher table, `TerminalService` over `node-pty`,
`cleanEnv`, `findProgram`; `session.ts`: folder resolution) and `renderer/features/terminal` (`TerminalDock`, `TermView`
over `xterm`). Vyasa's main process already has `BackendService`, an allowlist (`commands.ts`) and a preload that exposes
named channels only.

## Decisions

- **Main process modules** in `UI/src/main/terminal/`: `pty.ts` (`TerminalService`: tabs, input, resize, kill tree,
  bounded sizes), `agents.ts` (the fixed agent table: program, and the arguments for each mode), `processes.ts` (registry
  stored in `userData/processes.json`, status, start and stop built on `TerminalService`), `folder.ts` (resolve a
  checkout folder through `project.checkouts` and check it is an existing directory). The pseudo-terminal spawn function
  and the clock are injected, so the logic is tested without a real terminal.
- **IPC** channels `terminal:launchers`, `terminal:start`, `terminal:input`, `terminal:resize`, `terminal:close`,
  `process:list`, `process:save`, `process:remove`, `process:start`, `process:stop`; events `terminal:data`,
  `terminal:exit`, `process:status`. Each is added to the preload allowlist and takes plain ids and values.
- **Agents**: `claude` (new: none; continue: `--continue`; resume: `--resume`), `codex` (new: none; continue:
  `resume --last`; resume: `resume`), `opencode` (new: none; continue: `--continue`), `agy` (new only). A mode with no
  entry is not offered. The table is data, so a new flag is a one-line change.
- **Folder**: only the backend reports checkout folders (`project.checkouts`, local data for the UI, never placed in
  agent-facing text). The renderer sends `{ projectId, checkoutId }`; the main process looks the folder up and checks
  `statSync(...).isDirectory()` before spawning.
- **Windows launch**: a `.cmd` or `.bat` is started through `ComSpec /d /c <file>`; an `.exe` directly; the working
  folder of a managed program is the folder of its file. Arguments are an array, never a shell string.
- **Stop**: `taskkill /PID <pid> /T /F` on Windows (children of a batch file such as ComfyUI's launcher), `SIGTERM` to
  the process group elsewhere; `pty.kill()` alone leaves children running.
- **Quit**: `before-quit` is prevented once when programs run, a dialog offers Stop all or Cancel; sessions of agents are
  ended without asking.
- **Renderer**: a `TerminalDock` at the bottom of the window (tabs, a bar offering agents and modes for the selected
  project, resize handle remembered in local storage), a `Processes` screen with the list, status chips and
  Start/Stop/Restart, and Settings entries to add and edit. Strings go through the existing localization.
- **Packaging**: `node-pty` is a native module: it is rebuilt for Electron by `electron-builder install-app-deps` and
  unpacked from the asar archive. xterm packages are bundled by the renderer build.

## Failure handling

Agent not on PATH: shown as not installed, with the program name. Spawn failure, folder missing, program file missing:
a fixed message in the tab bar, nothing is left half-started. A session that exits keeps its output readable and shows the
exit code. A failed stop (access denied) is reported and the status stays running.

## Risks

- `node-pty` needs a native build for the pinned Electron version; failing to build blocks packaging. Mitigation: build
  it in the first slice before any UI work.
- Starting agents gives them the user's authority in a project folder: the safeguards are the fixed list, the checkout
  folder from the index, and explicit user action; no argument comes from the renderer.
- A program that ignores termination (a stuck ComfyUI): the tree kill is forced on Windows; elsewhere a second signal
  after a timeout.
