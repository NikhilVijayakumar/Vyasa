# Change Proposal: be-cli-build-and-install

## Why

`scripts/build_mcp.py` builds two PyInstaller bundles (`vyasa`, `vyasa-mcp`) and is named for MCP. With the CLI as the
product interface and the UI shipping next to it, the build must produce a product folder like ChitraKathaSutra's: one
CLI build the UI installer embeds, a `--dev` mode, and a launcher the UI can spawn in persistent mode.

## What Changes

- **tech-02-backend-build** (new, replaces the `standalone-build` capability): `scripts/build.py [--only cli|ui|all] [--dev]`.
- CLI build folder `Vyasa-CLI/` with `app/` (the `vyasa` package), `runtime/` (own Python environment with
  `nikhi-adhara-sutra` installed from PyPI), `config/` (`.env`, created once), `data/` (never touched), and a launcher
  `vyasa-cli.cmd` (and `vyasa-cli` on POSIX) that runs `python -m vyasa %*`.
- Environment: `VYASA_BUILD_PATH` (release) and `VYASA_DEV_PATH` (dev) replace `VYASA_MCP_OUT`; `VYASA_CLI` names the
  launcher for the UI.
- `--only ui` and `all` delegate to the UI build (`ui-cli-bridge` provides the electron-builder config that embeds `Vyasa-CLI/`).
- Remove `build_mcp.py` and the PyInstaller `build` extra.

## 1. Problem and Motivation

### Current Situation

`build_mcp.py` freezes two executables; `examples/config.toml` is copied once; the output root comes from `VYASA_MCP_OUT`.

### Problem

Frozen binaries cannot be updated in place, hide the Python runtime from the framework tooling (`adhara doctor`), and
are named after a retired interface. The UI needs one embeddable backend folder with a stable launcher.

## 2. Desired Outcome

### Goals

- [ ] One command builds the CLI (and optionally the UI) into a single product folder.
- [ ] A rebuild replaces `app/` only; `config/` and `data/` survive.
- [ ] The built launcher answers `version` and serves `--persistent`.

### Success Criteria

- [ ] A dev build runs `vyasa-cli version` and a persistent `system.hello` from an unrelated working directory.
- [ ] A rebuild with a higher version keeps `data/` and `config/.env` byte-identical.

## 3. Open Questions

- Keep an optional PyInstaller single-file build? (Planned: no.)
- Windows only first, as in the reference project? (Planned: Windows first; the POSIX launcher is included but untested.)
