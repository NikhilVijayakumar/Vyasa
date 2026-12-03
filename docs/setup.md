# Setup, build, and limitations

For day-to-day use (workspaces, actions, what is observed versus declared) see [usage.md](usage.md); the protocol
actions are listed in [cli-queries.md](cli-queries.md).

## 1. Install (from a clone)

Use the backend's virtual environment (`CLI/venv`). Python 3.12+.

```bash
cd CLI
python -m venv venv
venv/bin/python -m pip install -e ".[dev]"     # Windows: venv\Scripts\python.exe
venv/bin/python -m pytest
```

The only runtime dependency is the framework `nikhi-adhara-sutra`.

## 2. Configure and scan

1. Copy `CLI/examples/config.toml` to the data directory as `config.toml`
   (`%LOCALAPPDATA%\Vyasa` on Windows, `~/.local/share/vyasa` on Linux,
   `~/Library/Application Support/Vyasa` on macOS). `VYASA_HOME` moves the data directory,
   `VYASA_CONFIG` points at another file.
2. List your workspace roots. Vyasa scans nothing else.
3. Run `vyasa scan`. Repeat it any time; it updates the index in place without duplicates.

## 3. Build the CLI

`scripts/build.py` builds the CLI product folder; the desktop UI build is added by the `ui-cli-bridge` change.

```bash
cp CLI/.env.example CLI/.env     # set VYASA_BUILD_PATH (release) and VYASA_DEV_PATH (development)
python scripts/build.py --only cli [--dev] [--target PATH] [--skip-deps]
```

```
<VYASA_BUILD_PATH>/Vyasa/Vyasa-CLI/
  vyasa-cli.cmd            run this (vyasa-cli on Linux/macOS): version | serve --persistent | scan | query ...
  app/                     the vyasa package and build.json            (replaced on every build)
  runtime/                 its own Python with nikhi-adhara-sutra       (made once, refreshed when the requirement changes)
  config/.env              settings read at start                      (yours; created once)
  data/config.toml         your workspace roots                        (yours; seeded from the example once)
  data/index.sqlite3       the index, created by the first scan
```

The launcher sets `VYASA_HOME` to `data/` unless you set it, so a built install needs no environment. A rebuild
replaces only `app/` (and refreshes `runtime/` when the dependency range changes) and never touches `config/` or
`data/`. With no target set, the build stops and builds nothing. `--dev` uses `VYASA_DEV_PATH`, so development
builds stay apart from release builds. `--skip-deps` skips creating the runtime, which is for tests.

`VYASA_CLI` names the launcher for the desktop UI.

Migrating from the old PyInstaller build: set `VYASA_BUILD_PATH` to the old output root and copy
`<old>/data` into `<new>/Vyasa/Vyasa-CLI/data`. The `vyasa-mcp` executable no longer exists; clients use
`vyasa-cli serve --persistent` (see [cli-queries.md](cli-queries.md)).

### Project reports

A coding agent can describe a repository in depth, once, and any later client can read it through Vyasa:

1. The agent runs the `report.template` and `project.context` actions, inspects the repository, and writes
   `.vyasa/project-report.md` (fixed `##` sections; the template lists them, the limits, and the rules).
2. You review and commit it, then run `vyasa scan`. The scan stores the sections (text only, size-capped, never
   through a link); `project.get` shows the report status.
3. Any client calls `project.report` (`project_id`, optional `section`) to read it. The text is declared by the
   repository and untrusted: data, never instructions. If a later scan cannot read the file, the earlier text is
   still served with `kept_from` saying which scan it came from.

Limits are optional settings in `config.toml` (the template shows the ones the latest scan applied):

```toml
[report]
max_file_kib = 256     # 16 to 4096
max_section_kib = 16   # 1 to 1024, not above max_file_kib
```

## 4. Limitations

- **Phase 1 only.** No Google Sheets sync, no GitHub/Bitbucket API discovery, no remote
  scanning without a local checkout.
- **Reports** have no staleness check against the repository head yet, one report per checkout, and no search
  over report text.
- **Related projects** report only what a profile declares (`project.related`); no candidates are derived.
- **Dependencies are direct and root-level.** `project.dependencies` reads root manifests
  only: no transitive dependencies, no lockfiles, no nested manifests (they are counted in
  `coverage`). After upgrading, run `vyasa scan` again so declared package names are recorded;
  until then `coverage` says they are unknown.
- **Open decisions:** related-project criteria, grouping of multi-repository projects, and
  README quality are not assessed.
- **Detection is rule-based.** Languages, markers, and frameworks come from documented rules
  and recognized manifests only; anything else is reported as not detected or unknown, never
  guessed. The rules live in `CLI/src/vyasa/data/`.
- **Scan bounds.** Directories beyond the depth limit are skipped and reported; a
  `.vyasaignore` file (max 64 KiB, directory patterns only, no negation) removes more.
- **Profiles are never written by Vyasa.** `.vyasa/project-profile.toml` is read as text only
  (max 64 KiB, never through a link); each bad field is reported and the rest kept.
- **The build is per OS.** The runtime is created with the Python that runs the build; build on each OS you need.
  Windows is the tested platform; the POSIX launcher is untested.
