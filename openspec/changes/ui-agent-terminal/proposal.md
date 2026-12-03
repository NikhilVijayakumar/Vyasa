## Why

Working on an indexed project means leaving Vyasa to open a terminal, start a coding agent in the right folder, and
find the earlier conversation again. Vyasa already knows the projects and their folders. The sibling application
ChitraKathaSutra has an in-app terminal that starts a coding agent bound to what is on screen; Vyasa should offer the
same, with conversation control, and also start and stop the long-running local programs the owner works with (ComfyUI,
the audio server, the KathaSutra and ChitraKathaSutra apps) from one place.

## What Changes

- **agent-terminal** (new): a docked terminal in the Vyasa window. Select an indexed project, pick an agent (Claude Code,
  Codex, OpenCode, Antigravity), pick a mode (new conversation, continue the latest, resume a chosen one, where the agent
  supports it) and a session starts in that project's checkout folder. Sessions are tabs that keep running while the
  owner browses.
- **managed-processes** (new): a list of programs the owner registers once (name, program file, optional arguments),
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

- Agent flags for resume: Claude Code `--continue` and `--resume`, Codex `resume --last` and `resume`, OpenCode
  `--continue`; Antigravity is offered as new-only until its resume command is confirmed. Confirm the list and the
  installed versions.
- When the application quits with managed programs running: ask, then stop them (recommended), or leave them running?
- Should a managed program show a readiness hint (for example open its web address when the port answers)? Left out.
- Where the registered programs live: the application's own settings file (recommended: this is local to one machine and
  the UI) or the shared Vyasa data directory.
- Windows only first, as the rest of the packaging.
