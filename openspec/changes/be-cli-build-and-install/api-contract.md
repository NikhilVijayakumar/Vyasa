# Interface and Data Contract: be-cli-build-and-install

Status: Draft. No protocol or data-model change; this contract is the build and launcher interface.

| Item | Contract |
|---|---|
| Command | `python scripts/build.py [--target PATH] [--only cli, ui or all] [--skip-deps] [--dev]` |
| Environment | `VYASA_BUILD_PATH`, `VYASA_DEV_PATH`, `VYASA_CLI` (launcher path, read by the UI), `VYASA_DATA` (index and data override) |
| Launcher | `Vyasa-CLI/vyasa-cli.cmd [args]` runs `python -m vyasa [args]`; env `VYASA_CLI_HOME` is the build folder |
| Exit codes | 0 success; non-zero with a message on a missing target, a failed dependency install, or a failed UI build |
| Preserved | `config/`, `data/` |
| Replaced | `app/`, old installers and zips of the product folder |

Removed: `scripts/build_mcp.py`, `VYASA_MCP_OUT`, `vyasa-mcp[.exe]`. Migration: set `VYASA_BUILD_PATH` to the old output
root and move `<old>/data` to `<new>/Vyasa/Vyasa-CLI/data`.
