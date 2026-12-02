## 1. Prerequisites

- [ ] 1.1 Install `@nikhilvijayakumar/adhara-bridge` and confirm its API against its README and `docs/protocol-reference.md` in the adhara-sutra repo.
- [ ] 1.2 Replace the `github:` dependencies with `@nikhilvijayakumar/prati` and `@nikhilvijayakumar/astra`; fix imports; `npm run build` and tests pass.

## 2. Backend service

- [ ] 2.1 `BackendService` over the bridge: start, handshake, request, events, cancel, close, version mismatch; unit tests with a stub backend script.
- [ ] 2.2 `commands.ts` allowlist with parameter rules; tests for every rule and for rejection.
- [ ] 2.3 Backend state in the shell window (configured, connected, unavailable, stopped) with retry.

## 3. Features

- [ ] 3.1 Read slice: workspaces, projects search and details through Astra repository, view-model and Prati views.
- [ ] 3.2 Scan slice: confirm, progress events, cancel, partial outcome display.
- [ ] 3.3 Settings: launcher path and check.

## 4. Packaging and verification

- [ ] 4.1 electron-builder embeds `Vyasa-CLI/`; packaged launcher resolution; `scripts/build.py --only ui` delegation.
- [ ] 4.2 Verification evidence for each requirement; `openspec validate ui-cli-bridge --strict`.
