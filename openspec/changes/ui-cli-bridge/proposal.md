## Why

The desktop UI is a shell that does not talk to Vyasa, and it pulls Prati and Astra from GitHub. The backend is becoming
an AdharaSutra CLI (`be-adhara-cli-runtime`). The UI must call that CLI, not MCP, through the Electron main process,
and use the published npm packages.

## What Changes

- UI spawns the Vyasa CLI once in persistent mode and talks the AdharaSutra protocol (newline-delimited JSON, protocol 1.0) through the published npm package `@nikhilvijayakumar/adhara-bridge` (1.0.0, dependency-free Node client for that protocol).
- The renderer reaches the backend only through a main-process allowlist of actions (as in ChitraKathaSutra's
  `commands.ts`): action id plus validated flat parameters; argv and payloads are never built from renderer strings.
- Scans run as jobs; the UI shows `scan.progress` events and a cancel control.
- Dependencies: `@nikhilvijayakumar/prati` (0.1.2) and `@nikhilvijayakumar/astra` (1.1.2) from npm replace the
  `github:` references; imports change accordingly.
- Settings screen: `VYASA_CLI` launcher path, checked with `backend.version`; unavailable state per the existing
  `local-vyasa-integration` requirement.
- Build: electron-builder embeds `Vyasa-CLI/` as an app resource; `be-cli-build-and-install` provides the folder.

## Dependencies

`be-adhara-cli-runtime` (actions), `be-cli-build-and-install` (embeddable CLI folder). Astra and Prati stay the owners of
state/MVVM and UI components (`vyasa-dependency-ownership`).

## Open Questions

- Decided: the bridge is published to npm as `@nikhilvijayakumar/adhara-bridge` because every CLI app will use adhara; the UI depends on it.
- Decided: Astra and Prati npm versions keep the same APIs, so only dependency specifiers and imports change.
- Windows-only first? (Planned: yes, as in the reference project.)
