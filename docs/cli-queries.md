# Read-only CLI queries

The CLI exposes the existing indexed query services without starting MCP or scanning:

- `vyasa query version` reports the installed backend version.
- `vyasa query status` returns index status and freshness.
- `vyasa query search --query NAME --technology KEY --limit 50 --cursor CURSOR` searches the index; all options are optional.
- `vyasa query project PROJECT_ID`, `dependencies PROJECT_ID`, `context PROJECT_ID`, and `report PROJECT_ID` read the corresponding indexed data.

Query output is JSON. Indexed success results use the existing schema_version, data and meta envelope. Errors return an error object and nonzero exit code. The index is opened read-only and must already exist; queries never scan or create it. Repository-origin content is untrusted. `VYASA_HOME` selects the data directory when explicitly set; otherwise the standalone bundle uses its sibling data directory.

## Workspace selection

`vyasa query workspaces` lists configured roots and their accessibility without creating an index. `vyasa query search --workspace ROOT` filters before pagination. `vyasa scan --workspace ROOT` scans one configured root; omit the option to scan all configured roots. An unconfigured root is rejected. Workspace paths are local data. Use `vyasa query capabilities` to detect project scan support, then `vyasa scan --project PROJECT_ID --json` to scan indexed checkouts for one project. Exit 1 covers both partial and failed scans; read the JSON status and per-checkout results. A project scan does not refresh workspace-wide freshness.

`vyasa query technologies` lists the versioned detector registry without opening the index. These are supported filters, not a claim that any project uses them.

`vyasa workspace set-name --root ROOT --name NAME` assigns local human-managed display metadata to a configured root. Workspace listings include nullable `name`; configuration and index are unchanged. Back up `data/workspace-names/` with the rest of the installation data.

## Protocol server for the desktop application

`vyasa serve --persistent` runs the backend as an AdharaSutra application: newline-delimited JSON on standard input and output (protocol 1.0), diagnostics on standard error. Send `system.hello` first, then requests such as `{"kind":"request","protocol_version":"1.0","request_id":"1","action":"project.search","payload":{"query":"billing"}}`. `system.help` lists the actions.

| Action | Payload | Same as |
|---|---|---|
| `backend.version`, `backend.capabilities`, `technology.list`, `workspace.list`, `index.status` | none | `query version`, `capabilities`, `technologies`, `workspaces`, `status` |
| `project.search` | any of `query`, `state`, `provider`, `identity_status`, `language`, `language_status`, `documentation_only`, `has_code`, `has_documentation`, `marker`, `marker_state`, `technology`, `workspace`, `activity`, `sort`, `limit`, `cursor` | `query search` |
| `project.get`, `project.dependencies`, `project.context`, `project.report` (optional `section`) | `project_id` | `query project`, `dependencies`, `context`, `report` |
| `project.checkouts` | `project_id` | none (desktop application only: the only action that returns checkout paths) |
| `project.related` | `project_id`, optional `relationship_types`, `limit`, `cursor` | none yet |
| `profile.guide`, `report.template` | none | none yet |
| `workspace.add`, `workspace.set_name` | `root` (and `name`) | `workspace add`, `workspace set-name` |
| `project.set_activity` | `project_id`, `activity` | `project set-activity` |
| `analysis.repos` | any of the `project.search` filters (without `sort`), `limit` (1 to 500, default 200), `cursor` | `query analysis` |
| `usage.refresh`, `usage.summary` | none | `usage refresh`, `usage summary` |
| `usage.query` | `group_by` (project, workspace, agent, model, day), optional `from`, `to` (YYYY-MM-DD), `agent`, `workspace`, `project_id`, the `project.search` filters (`query`, `state`, `provider`, `identity_status`, `language`, `language_status`, `documentation_only`, `has_code`, `has_documentation`, `marker`, `marker_state`, `technology`, `activity`), `limit`, `cursor` | `usage query --group-by …` |
| `scan.run` | optional `workspace` or `project_id` | `scan` |

Results use the same envelope as the commands. A failure keeps its Vyasa error code as the error `code` (the framework labels it category `internal`; read `code`). `scan.run` returns `{"job_id": ...}` at once; `scan.progress` events follow after each workspace root, and `system.jobs.get` returns the result. `system.cancel` stops the scan after the root in progress, which is kept; roots not reached are not claimed as scanned.

## Agent token usage

`vyasa usage refresh` reads the local logs of Claude Code (`~/.claude/projects`), Codex (`~/.codex/sessions`) and OpenCode (`opencode.db`) into the index, re-reading only files that changed; `VYASA_CLAUDE_DIR`, `VYASA_CODEX_DIR` and `VYASA_OPENCODE_DB` override the locations. Each agent reports `ok`, `no_data` or `unavailable`. Antigravity is not read. `usage summary` gives totals, per-agent coverage and the refresh time. `usage query --group-by project|workspace|agent|model|day` returns groups ordered by total tokens, each with input (excluding cached input), output (including reasoning), cache read and write, sessions, last use and an estimated cost. Cost is an estimate: an agent's recorded cost is used, otherwise tokens are priced from `data/pricing.json` (approximate, editable); a model missing from the table has tokens and a null cost, counted in `unpriced_tokens`. Usage in a folder that is no indexed checkout is the `unmapped` group; any project filter excludes it. Usage is machine-local and never synchronized.

## Repository analysis facts

`vyasa query analysis [--workspace ROOT] [--limit N] [--cursor C]` (action `analysis.repos`, capability `repo_analysis`) returns one flat row per project for workspace analysis: identity and state, the owner's activity mark, workspace, provider, host, organization and repository name (from the remote identity: the name is the last path segment, the organization all earlier ones), the number of active checkouts, file counts with their status (`complete`, `partial`, `failed`, `unknown`), languages, technologies, nine markers, the last commit and last activity times, and whether a report and a valid profile were indexed. Each marker is `true` when detected, `false` only after a complete observation made under rules that knew the marker, and `null` otherwise; `knowledge` (a root `knowledge/profile.json`) is `null` until a checkout is rescanned. A project with several active checkouts takes its facts from the first one by path. Git times come from `.git/logs/HEAD` read as text (Git is never run); a fresh clone has activity but no commit time, a repository without a reflog has status `none`, and an unscanned one is `unknown`. Rows carry no checkout paths. A read never migrates the index: rescan to populate the new facts.

### Stack, e2e tests and UI mockups

`vyasa query technologies` now lists, for each technology, `stack` (a framework or engine rather than a library or tool) and `detected_by` (`dependency`, `file` or both). Besides dependencies, engines are recognised by project file names, read from names only: `project.godot` (Godot), `*.uproject` (Unreal Engine), `ProjectSettings/ProjectVersion.txt` (Unity). The catalogue also covers Electron, Tauri, PySide, PyQt, React Native, Streamlit, Gradio, Playwright, Cypress, Selenium, Bevy and pygame. GDScript (`.gd`) is a language. `analysis.repos` rows carry `primary_language` (the language with the most files) and two more markers: `e2e_tests` (an `e2e`, `end-to-end`, `cypress` or `playwright` folder at any depth, `*.e2e.*`, `*_e2e.py`, Playwright, Cypress or WebdriverIO config files) and `ui_mockups` (a `mockups`, `wireframes` or `prototypes` folder, or `*.fig`, `*.sketch`, `*.xd` files). Repositories scanned before this version read unknown for the new markers until rescanned. A folder is a project when it has `.git`, or one of these project files (Git is optional): `pyproject.toml`, `requirements.txt`, `setup.py`, `package.json`, `Cargo.toml`, `go.mod`, `project.godot`, `pom.xml`, `build.gradle`, `build.gradle.kts`, `Gemfile`, `composer.json`, `pubspec.yaml`, `Package.swift`, a `*.uproject` or `*.sln` file, or the Unity layout (`Assets` and `ProjectSettings` folders with `ProjectSettings/ProjectVersion.txt`). A project is a boundary: nested ones are not listed separately. Add the folder that holds such projects as a workspace root to index them.

### Repositories with several components

A Git folder that holds several components (for example an Electron front end in `UI/` and a Python back end in `CLI/`) is **one** repository with one row of facts. Its technologies are the union of what its components declare: besides the root manifests, supported manifests up to three folders below the root are read for technologies only (at most 20 per repository, nearest the root first; not inside `tests`, `examples`, `fixtures`, `docs`, `vendor`, `skills`, `worktrees` and similar folders, nor inside hidden folders such as `.claude`). Their dependencies are not the repository's dependencies and their names are not declared names. `analysis.repos` rows list `components` (`{path, ecosystems}`, the root is `.`), and a technology found in a component names that manifest as its source. Manifests beyond the limits are still counted as nested and not parsed.

### Activity from evidence

A project's `activity` is its **effective** activity: the owner's mark when set (`project set-activity --activity active|inactive`), otherwise derived from evidence: `active` when the newest of the last git commit and the last file change (the newest modification time among the files the scan listed, outside excluded folders; times in the future ignored) is within the activity window of the project's workspace, `inactive` when older, `unknown` when there is no evidence (the last git activity time is used only when neither exists). `activity_mark` is the owner's mark (or null) and `activity_source` is `mark`, `evidence` or `none`. `--activity auto` (action `project.set_activity` with `auto`) clears the mark. The window is `activity_days` per workspace, 14 by default (1 to 3650): `vyasa workspace set-activity-days --root ROOT --days N` or action `workspace.set_activity_days`; `workspace.list` returns it. The `activity` filter of `project.search`, `analysis.repos` and `usage.query` matches the effective value; `analysis.repos` rows also carry `last_change_at` and `activity_days`. The derived value is computed when asked, so it moves with time and with the window; a scan never changes a mark. Repositories scanned before this version have no file change time until rescanned, and an index older than this version reads the mark only.

### Workspace rules

A workspace can carry its own rules, judged by a coding agent. A rule is a markdown file in the data folder (`<data>/rules/<workspace-key>/<id>.md`, `type: Rule`; nothing is written in a workspace or repository) with an id, title, severity (`action`, `attention`, `info`), an optional filter text and 1 to 12 ordered steps, each a task and the skill it follows. `vyasa rule save --root R --file rule.json` stores it as a **draft**; `vyasa rule approve --root R --id I --hash H` approves the exact version whose hash `rule get` showed, and any later edit makes it a draft again. `vyasa rule author --root R --description T` starts a run in which an agent drafts a rule (saved as a draft, never overwriting one).

Evaluation is planned, then started: `vyasa rule plan --root R --rule I [--rule J] [--project P] --agent claude` creates nothing but a plan and reports repositories, rules, runs and `skipped_fresh`; `vyasa rule start --plan P` queues one run per repository and rule. `vyasa rule next --root R` returns the run to hand to the agent (one at a time; its checkout folder is included) and `vyasa rule cancel --root R` stops the queue. The agent, working in the repository folder, runs `vyasa rule task RUN` to read its task and `vyasa rule submit RUN` (JSON on standard input) to hand back `{verdict: pass|fail|unknown, score?, findings: [{severity, title, location, evidence, recommendation}]}`; the answer is bounded (64 KiB, 50 findings), sanitized and accepted once. `vyasa rule results --root R [--rule I]` gives one row per approved rule and repository: `unknown` when never run, `source: agent` always, `stale` when the repository has had commit activity since, `outdated` when the rule changed since. Actions: `rule.list`, `rule.get`, `rule.save`, `rule.delete`, `rule.approve`, `rule.author.start`, `rule.run.plan|start|next|cancel|list`, `rule.results`; capability `workspace_rules`. Rules, approvals, runs and results stay on this machine.

### Workspace profile

`vyasa workspace set-profile --root R [--focus TEXT] [--look-for TEXT] [--agent NAME]...` (action `workspace.set_profile`, capability `workspace_profile`) records what a workspace is focused on (at most 1000 characters), what to look at and why (2000) and the agents it needs (at most 8 names); `workspace.list` returns `focus`, `look_for` and `agents`. The text is local human-written metadata. An agent reading the task of a rule run or a rule draft gets the focus and the what-and-why first. `vyasa rule save --root R --file -` takes the rule as JSON on standard input.
