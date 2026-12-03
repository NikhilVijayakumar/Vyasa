## 1. Prerequisites

- [x] 1.1 Installed `@nikhilvijayakumar/adhara-bridge` 1.0.0 (published). It declares only an `import` export, so a CommonJS main process cannot resolve it at run time: electron-vite now bundles it into the main output (`externalizeDepsPlugin` exclude). A 1.0.1 with a `default` export condition would remove the workaround.
- [x] 1.2 (Prati 0.1.2 and Astra 1.1.2 from npm; imports changed; `npm run build` and typecheck pass) Replace the `github:` dependencies with `@nikhilvijayakumar/prati` and `@nikhilvijayakumar/astra`; fix imports; `npm run build` and tests pass.

## 2. Backend service

- [x] 2.1 (`UI/src/main/backend.ts`, `launch.ts`; `tests/backend-service.test.cjs` against the real backend: handshake, backend error codes, scan job with progress events, one-workspace and one-project scans, cancel, restart after close, no-launcher message) `BackendService` over the bridge: start, handshake, request, events, cancel, close, version mismatch; unit tests with a stub backend script.
- [x] 2.2 `commands.ts` allowlist with parameter rules (`tests/commands.test.cjs`: every channel's action, every rule, rejections, unknown keys dropped).
- [ ] 2.3 Backend state in the shell window (configured, connected, unavailable, stopped) with retry. Partly done: the unavailable state ("Vyasa CLI was not found") and Settings show the backend version, the main process emits `vyasa:backend-stopped` and the next call restarts the backend; the renderer does not yet show a stopped banner or a retry control.

## 3. Features

- [x] 3.1 (already built on the old per-call CLI; now served through the allowlist and the persistent backend; the real-app journeys `deployed-backend-electron`, `project-scan-electron`, `out-of-order-electron` and `project-scan-integration` pass against a freshly built CLI) Read slice: workspaces, projects search and details through Astra repository, view-model and Prati views.
- [x] 3.2 Scan slice: confirm, progress (`n / total` roots), a Stop control, cancelled and partial outcomes (the renderer progress and Stop control were typechecked and built but are not exercised by an automated UI test).
- [x] 3.3 Settings: launcher path chosen with a file dialog and checked by the version call (existing screen, now launcher-based).

## 4. Packaging and verification

- [x] 4.1 (`electron-builder.config.cjs` + `scripts/build.py`; `npm run pack` produced `win-unpacked` with `resources/Vyasa-CLI`; the packed app listed projects from its bundled CLI; the installer target was not built) electron-builder embeds `Vyasa-CLI/`; packaged launcher resolution; `scripts/build.py --only ui` delegation.
- [ ] 4.2 Verification evidence (`npm test` passes; `openspec validate ui-cli-bridge --strict` below) for each requirement; `openspec validate ui-cli-bridge --strict`.
