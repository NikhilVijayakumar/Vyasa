## Why

Working on an indexed project means leaving Vyasa to open a terminal, start a coding agent in the right folder, and
find the earlier conversation again. Vyasa already knows the projects and their folders. The sibling application
ChitraKathaSutra has an in-app terminal that starts a coding agent bound to what is on screen; Vyasa should offer the
same, and also start and stop the long-running local programs the owner works with (ComfyUI,
the audio server, the KathaSutra and ChitraKathaSutra apps) from one place.

## What Changes

- **agent-terminal** (new): a docked terminal in the Vyasa window. Select an indexed project, pick a coding agent (Claude
  Code, Codex, OpenCode, Antigravity) and it starts bare, with no arguments, in that project's checkout folder. The user
  then types whatever they like in it, including the agent's own resume and continue commands; Vyasa adds no modes or
  commands. Each start is its own tab, and tabs keep running while the owner browses.
- Where it lives: the **Work** tab (`ui-workspace-first-layout`): the user chooses a workspace and a repository there, and the dock offers the four agents for it. The terminal is the one from ChitraKathaSutra (`node-pty` + `xterm`, same Electron version), ported.
- **managed-processes** (new; not part of the first delivery, taken after the agent terminal): a list of programs the owner registers once (name, program file, optional arguments),
  with Start, Stop and Restart, a status, and the output in a terminal tab. The owner's four to begin with are the
  ComfyUI launcher batch file, the audio.cpp server executable, and the two run-ui.cmd launchers; none is built into
  the application.
- The folder of a project comes from the backend through a new action (`project.checkouts`, change
  `be-project-checkouts-action`); the renderer never supplies a path, a program or an argument.
- Pseudo-terminal support is added to the main process (`node-pty`) and a terminal view to the renderer (`xterm`).

## Dependencies

`be-project-checkouts-action` (the folder of a project's checkouts). `ui-cli-bridge` (the persistent backend service and
the main-process allowlist this builds on).

## Open Questions

- The program names on PATH for the four agents (`claude`, `codex`, `opencode`, `agy`): confirm them against the installed versions.
- Is a plain shell tab in the project folder wanted too (the user types any command)? Left out; it would be one more entry in the fixed list.
- When the application quits with managed programs running: ask, then stop them (recommended), or leave them running?
- Should a managed program show a readiness hint (for example open its web address when the port answers)? Left out.
- Where the registered programs live: the application's own settings file (recommended: this is local to one machine and
  the UI) or the shared Vyasa data directory.
- Windows only first, as the rest of the packaging.
