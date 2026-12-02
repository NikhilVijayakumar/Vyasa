## Context

Reference: `ChitraKathaSutra/ui` (main-process command table, Astra repository then view-model hook then view). Vyasa UI
today: electron-vite, React, Prati and Astra from GitHub, `src/main`, `src/renderer`, no backend calls.

## Decisions

- **Process boundary**: a `BackendService` in the main process owns the child process through `Bridge` from
  `@nikhilvijayakumar/adhara-bridge` (`start`, `request`, `on("event")`, `cancel`, `close`): spawn the launcher with
  `serve --persistent`; the bridge sends `system.hello`, correlates responses and rejects a protocol version mismatch. It starts lazily, restarts on user retry, closes on quit.
- **Allowlist**: `src/main/commands.ts` maps UI command ids to `{ action, rules }`. Each rule validates one parameter
  (project id pattern, bounded integers, enum sort keys). Responses are returned as the backend `data`.
- **Renderer**: Astra repository wraps `IpcService`; view-model hooks hold state; views use Prati components. No
  Node integration, context isolation stays on (existing requirement).
- **Settings**: `VYASA_CLI` from the app settings or `.env`; checked by running `backend.version`.
- **Packaging**: `electron-builder.config.cjs` copies the built `Vyasa-CLI/` to `resources/Vyasa-CLI`; in packaged mode
  the launcher is resolved relative to `process.resourcesPath`, in dev from `VYASA_CLI`.
- **Dependencies**: npm packages replace Git dependencies; the bridge is the only protocol client; it has no dependencies of its own.

## Failure handling

Spawn failure, handshake timeout, protocol version mismatch, unexpected exit and request errors each map to a distinct
UI state with a retry. No request is retried automatically after a write action.

## Risks

- Astra 1.1.2 may have changed APIs relative to the Git version in use.
- A sequential persistent protocol means long reads queue behind a scan job unless the job returns immediately (it does).
