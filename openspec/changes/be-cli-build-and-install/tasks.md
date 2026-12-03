# Tasks: be-cli-build-and-install

Depends on `be-adhara-cli-runtime` (the package must run under `python -m vyasa`).

## Prerequisites

- [ ] 1.1 Write the knowledge decision `cli-ships-with-own-python-runtime` (open); open questions answered by building (Windows first, no PyInstaller).

## Vertical slices

- [x] 2.1 `scripts/build.py --only cli [--dev]` builds the layout and launcher (evidence: `CLI/tests/test_build.py`, 6 tests with `--skip-deps`: layout, launcher content, rebuild preservation, no-target refusal, dev path separation, settings file read).
- [x] 2.2 Framework install into `runtime/`; the self-check runs `vyasa-cli version` (evidence: `VYASA_BUILD_INSTALL=1` test installs nikhi-adhara-sutra 1.0.1 from PyPI and the launcher prints 0.1.4; manual end-to-end: built into a temp folder, then `vyasa-cli serve --persistent` from an unrelated directory answered `system.hello` and `backend.version`). Added a `version` command and made `vyasa.__version__` the single version source (pyproject reads it; the backend and the build use it) because the app folder has no package metadata.
- [x] 2.3 Rebuild preservation test (`config/`, `data/`); `app/` is staged as `app.new` and swapped in last.
- [x] 2.4 `--only ui` and `all` delegation to the UI build: dev builds the UI in place and writes `run-ui.cmd`; release runs electron-builder with `VYASA_CLI_BUNDLE`. Evidence: a `--dev --only all` build in a temp folder produced a working `run-ui.cmd`; `npm run pack` embedded `Vyasa-CLI` (no data, no config/.env) and the packed `Vyasa.exe` listed projects from its bundled CLI.
- [x] 2.5 Removed `scripts/build_mcp.py`, `test_standalone_install.py`, `VYASA_MCP_OUT` and the `build` extra; rewrote `docs/setup.md`, `CLI/.env.example`, README, AGENTS.md and usage.md references. No `mcp` remains in `src/`, `scripts/`, `pyproject.toml` or the docs other than detector data about other projects' dependencies, the declared-interface vocabulary, `docs/reviews` (dated records), historic slice names, and the removal decision. Frozen-executable data-directory logic is unchanged (now unused).

## Verification and closeout

- [x] 3.1 Clean-path run of the built launcher done (see 2.2); backend suite 1185 passed, 12 skipped; `verify_workflows.py`, `adhara verify --strict` (baseline updated for the new snippets), `sync_skills.py --verify` pass.
- [ ] 3.2 neat-freak closeout; archive replaces the `standalone-build` capability.
