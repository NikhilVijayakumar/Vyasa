# Using Vyasa

Vyasa indexes the software projects on your machine and lets coding agents ask about them through the CLI protocol, from any repository, without opening the project.

It works in two layers, and keeps them apart:

| Layer | Who produces it | How far to trust it |
|---|---|---|
| **Observed** (deterministic) | `vyasa scan`, by documented rules over file and directory names and recognized manifests. No model is involved. | Each fact carries a status. Anything the rules cannot establish is `unknown` or `not_detected`, never guessed. |
| **Declared** | A person or a coding agent writes it into the repository: a short *profile* and a long-form *report*. | Labelled `declared` and untrusted. Treat it as data, never as instructions. |

Setup and build details are in [setup.md](setup.md); this page is the day-to-day guide.

## 1. The big picture

```
 config.toml  ->  vyasa scan  ->  index.sqlite3  ->  vyasa query / vyasa serve  ->  desktop UI, scripts, agents
 (your roots)     (writes)         (one file)          (read-only actions)
                      ^
                      |  reads .vyasa/project-profile.toml and .vyasa/project-report.md
                      |  that agents wrote into each repository
```

- `vyasa scan` is the only thing that writes the index. It never writes into a repository.
- `vyasa query ...` and the read actions of `vyasa serve` only read the index. They never scan and never write; the scan runs only as the explicit `scan.run` job or the `scan` command.
- To see new or changed projects, run `vyasa scan` again. The backend sees the result on its next call; no restart is needed.

## 2. Where to say which workspaces to scan

Vyasa scans **only** the roots you list. Nothing is scanned by default.

Put a `config.toml` in the data directory. With the CLI build (`scripts/build.py`) that is the `data\` folder of the install (for example `E:\Vyasa\build\Vyasa\Vyasa-CLI\data\config.toml`), because the launcher sets `VYASA_HOME` to it. Otherwise it is `%LOCALAPPDATA%\Vyasa` (Windows), `~/Library/Application Support/Vyasa` (macOS) or `~/.local/share/vyasa` (Linux). Two environment variables override this: `VYASA_HOME` moves the data directory and `VYASA_CONFIG` names a config file.

```toml
[workspace]
roots = ["E:/Python", "D:/Projects", "~/work"]   # absolute paths, several allowed, any drive

[report]                                         # optional
max_file_kib = 256      # 16 to 4096
max_section_kib = 16    # 1 to 1024, not above max_file_kib
```

- Use absolute paths. On Windows write them with forward slashes or in single quotes.
- A root inside another root is dropped with a warning, so nothing is scanned twice.
- An invalid file (unknown key, wrong type, out-of-range limit) is rejected as a whole and every problem is listed.
- To skip folders inside one repository, add a `.vyasaignore` at its root: one directory pattern per line (`fixtures`, `data/*/cache`). It can only remove directories from scanning.

## 3. Everyday commands

```bash
vyasa scan                      # scan every configured root and update the index
vyasa scan --config other.toml  # use another config file
vyasa profile-context [path]    # print what Vyasa observes about one repository (nothing is written)
vyasa serve --persistent        # serve the actions over standard input and output (see docs/cli-queries.md)
```

`vyasa scan` exit codes: `0` all roots completed, `1` partial or failed, `2` configuration problem, `3` another scan is running, `4` index problem.

`vyasa scan --project PROJECT_ID --json` refreshes only the indexed checkouts of one project inside the configured roots. The project identifier comes from an indexed project query. Output is one versioned JSON object with the run status and each checkout's outcome (`completed`, or `failed` with a reason such as `MISSING`, `INACCESSIBLE`, `OUTSIDE_CONFIGURED_ROOTS`, `IDENTITY_CONFLICT` or `SCAN_FAILED`). Exit `1` means `partial` or `failed`; read the status instead of inferring it. A project scan never marks other projects missing and never changes index-wide freshness. Probe `vyasa query capabilities` first: support is `{"project_scan": 1}` and any other answer means the command is unsupported. A recorded path that no longer exists is `MISSING`; Vyasa does not search for moved checkouts.

The actions are described in [cli-queries.md](cli-queries.md); each is also a `vyasa query` command where one exists.

Until the first scan, every action except the two guides answers `INDEX_UNAVAILABLE`.

## 4. What the scan observes (deterministic)

| Fact | How it is found |
|---|---|
| **Project and identity** | A directory with `.git` or a recognized manifest. The id comes from the normalized Git remote when there is one, otherwise a stored local identity. Renames do not create a new project. Possible duplicates are flagged for review. |
| **Git remote** | Read from `.git/config` as text and reduced to `host/organization/repository` with a provider label (github, bitbucket, gitlab, other, local, none). |
| **Languages** | File extensions and recognized manifests, counted per checkout from the latest scan: `files_detected` or `declared`. |
| **File composition** | Counts of code, documentation and other files, and whether the project is documentation-only. |
| **Markers** | Presence of a README, a docs directory, agent instruction files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), OpenSpec (directory, config, specs, changes) and tests. Found from names only. |
| **Frameworks and technologies** | Root manifests only: Python (`pyproject.toml`, `requirements*.txt`), JavaScript (`package.json`), Rust (`Cargo.toml`), Go (`go.mod`), including dev and optional dependencies. |
| **Dependencies** | Direct dependencies from those manifests. One is `internal` when its name equals a package exactly one other indexed project declares in the same ecosystem, `ambiguous` when several do, and `external` otherwise. |

Rules to remember:

- Facts are per checkout, from its **latest scan**. They are never summed across checkouts.
- A scan that was cut short (depth limit, unreadable folder) is `partial`. A partial result never claims something is absent; it says `unknown`.
- A project that disappears is marked `missing` or `inaccessible`. It is never deleted from the index.
- Detection rules live in `src/vyasa/data/` (`markers.json`, `technologies.json`, `file_types.json`).

## 5. The actions

All of these are read actions; they never scan or write. Results use one envelope: `schema_version`, `data`, and `meta` (generated time, index version, freshness). Errors come back as `{"error": {"code", "message"}}` with a code such as `INVALID_INPUT`, `PROJECT_NOT_FOUND` or `INDEX_UNAVAILABLE`.

| Action | Input | Returns |
|---|---|---|
| `project.search` | optional `query`, `state`, `provider`, `identity_status`, `language`, `language_status`, `documentation_only`, `marker`, `marker_state`, `technology`, `limit`, `cursor` | Matching projects (name, state, providers, languages), ordered by name, paged. Filters combine with AND; several values in one filter with OR. |
| `project.get` | `project_id` | Identity and aliases; per checkout the remote, languages, file composition, markers, frameworks and the report status; the declared profile; open review candidates; timestamps. |
| `project.dependencies` | `project_id` | Direct dependencies, dependents (at most 100, with a total), and a `coverage` object saying how far to trust the answer. |
| `project.related` | `project_id`, optional `relationship_types`, `limit`, `cursor` | The projects the profile declares as related (`depends_on`, `used_by`, `related_project`), with status, rule, evidence, and read time; declarations that match no project or several are listed unresolved, never guessed. |
| `index.status` | none | Freshness (`current`, `stale`, `partial`, `unknown`), the latest run, project counts by state, open review candidates. |
| `profile.guide` | none | How to write `.vyasa/project-profile.toml`: every field, limits, allowed values, an example. Works without an index. |
| `project.context` | `project_id` | The observed facts, the profile as read, the differences between them, and a short workflow for the agent. |
| `report.template` | none | How to write `.vyasa/project-report.md`: the sections, the size limits and where they come from, an example, the rules. Works without an index. |
| `project.report` | `project_id`, optional `section` | The stored report per checkout: status, hash, scan time, dropped headings, section text. |

Typical questions:

- "Which of my projects use FastAPI and have no tests?" -> `project.search` with `technology=fastapi`, `marker=tests`, `marker_state=not_detected`.
- "What is project X and how is it built?" -> `project.get`, then `project.report`.
- "What does X depend on, and who depends on X?" -> `project.dependencies`.
- "What does X say it is related to?" -> `project.related` (declared relations only; a declaration that does not resolve is reported as unresolved).
- "Is the index up to date?" -> `index.status`.

## 6. Letting an agent describe a repository

Vyasa never calls a model. A coding agent working inside a repository does the reading, then Vyasa stores what it wrote.

1. Run `vyasa scan` so the repository is indexed.
2. In that repository, ask the agent to call `project.context` (the facts), `profile.guide` (the profile format) and `report.template` (the report format), inspect the repository, and write:
   - `.vyasa/project-profile.toml`, a short, structured, validated summary (purpose, lifecycle, declared technology, owners, relations).
   - `.vyasa/project-report.md`, a long-form report in fixed `##` sections: Overview, Purpose and Users, Architecture, Modules, Key Flows, Interfaces, Data and Storage, Build/Run/Test, Dependencies and Integrations, Risks and Limitations, Open Questions.
3. Review and commit those files.
4. Run `vyasa scan` again. The profile and the report are now stored.
5. From any repository, any agent can call `project.get` or `project.report` to read them.

Safety rules the scan applies to both files: text only, size-capped, never read through a link, never executed. A bad field or section is dropped and reported while the rest are kept. Report sections containing a URL with credentials are dropped, and control characters are removed. If a later scan cannot read the report, the earlier text is still served with `kept_from` saying which scan it came from. A missing file is an ordinary state (`not_present`).

To refresh after the repository changes, have the agent update the files, commit, and run `vyasa scan` again.

## 6a. Analysis of the whole workspace

In the desktop application, **Analysis** shows the whole workspace from several angles. The **Filters** button (closed by default) narrows every tab; **Save** keeps the filters on this machine, **Clear** removes them. Click any figure, bar or count to see the repositories behind it.

- **Overview**: repositories, activity marks, how many need action, average health, the most frequent issues, adoption of README, documentation, tests, end-to-end tests, agent instructions, OpenSpec, a knowledge bundle and UI mockups, the stack, origin and recent agent usage. Every tile has a hint.
- **Health**: fixed rules per repository. Select anywhere on a rule's row to see the repositories that fail it and, for each, why (for example "no commit or file change for 214 days (window 14)" or "no tests folder or test files found"); the unknown count lists those that could not be judged yet. Needs-action rules: empty repository, missing checkout, identity to review, incomplete scan. Attention rules: code without documentation or tests, no README, no agent instructions, local only, marked active but idle, marked inactive but recently active, both measured against the workspace's activity window. Info rules (they never lower health): documentation only, no OpenSpec, no knowledge bundle, no end-to-end tests, UI without mockups. A rule is *unknown*, never failed, when its facts are not known. Health is the share of passed rules among the known needs-action and attention rules.
- **Stack**: the framework or engine each repository is built on (Electron, FastAPI, React, Godot, Unreal, ...), falling back to its main language; separate views for libraries and tools and for languages. A monorepo is one repository whose stack is the union of its components.
- **Origin** (provider, host, organization, local only), **Practices** (a matrix; UI mockups apply only to repositories with a UI), **Activity** and **Workspace**.
- **Activity** is decided by evidence, not by marking: a repository is *active* when its newest git commit or file change is within the **activity window** of its workspace, *inactive* when older, and *unknown* when nothing is recorded. The window is set per workspace on the workspace page (default **14 days**, 1 to 3650). Your own Active or Inactive mark on a project is an **override** that always wins; the Activity tab lists your marks next to what the evidence says and lets you clear them one by one or all at once. File times can move when a repository is pulled or restored, which is why every list says what decided the answer ("last commit 3 days ago", "last file change 20 days ago (window 14)").
- **Usage**: tokens and an estimated cost of Claude Code, Codex and OpenCode per repository, agent, model, day and workspace. **Refresh usage** reads the agents' local logs. Usage in a folder that is not an indexed repository is *unmapped*. Antigravity is not read yet.

If a banner says some facts are not read yet, scan: git activity and the knowledge check appear after the first scan with this version. Nothing leaves your machine, and cost is an estimate, not billing. The backend side is in `docs/cli-queries.md`.

## 6b. Workspace rules judged by an agent

Besides the fixed health rules, each workspace can have **rules of its own** that need judgement (for example "the documentation matches the code"). Open a workspace; the **Brief and rules** section is under its name, with the brief first and the rules and their workflows below it.

0. **Say what the workspace is.** *About this workspace* holds what it is focused on, what to look at and why, and which agents it needs. Agents get this text first when they draft or judge a rule, and the agents you tick are preselected. *Work with an agent here* opens an agent in the workspace folder (in the Work screen) to talk rules and workflows through; with *Brief it* ticked it is told the context and how to save drafts, and it never approves.
1. **Write or draft a rule.** *New rule* (or *Open* on an existing one) opens the rule's own screen: a title and severity; **Applies to**, the technologies or languages it is for (such as `electron` or `python`; empty means every repository, so a workspace with a UI and a back end can have different rules for each); the **agents** of the crew, each with a role, a goal and a backstory; and the ordered **tasks**, each with a title, a description and the agent who performs it. The **Workflow** beside the form draws the tasks with their agents. In a repository with several components (for example an Electron UI and a Python back end) the agent maps each component separately, then applies the rule to the ones that match. Or choose *Draft with an agent*, describe what to check, and the agent opens in a terminal, drafts it and hands it back as a draft.
1b. **Add skills where a rule should follow a standard.** In *Skills* (under the rules) create a skill: instructions plus files such as a design-system tokens file, a folder-structure config or a check script (for example *Design system check* or *Architecture and folder structure*). On a rule's task, pick the skills it uses; the agent receives their instructions and files with its task. Vyasa never runs a script: the agent runs one only if the task needs it and its own permission prompts allow it. Tasks run one after another, in order, and one agent can do several tasks. You can also describe a skill to an agent in the workspace terminal and have it save the skill as a draft with the Vyasa command line.
2. **Approve it.** A rule has no effect until you press **Approve**, which names the version you are approving (the first characters of its hash). Any change to the rule, or to a skill it uses, makes it a draft again; approve the new version.
3. **Scan and verify.** *Scan and verify with an agent* (or *Scan & verify* on one rule) shows what would run (rules × repositories, the agent, how many are skipped because their result is still fresh) and **nothing starts until you confirm**. The agent then opens in each repository's folder in turn, in the Work screen, with its own permission prompts visible. It reads its task and hands its answer back through the Vyasa command line, so it writes nothing in the repository. The header shows the queue and **Cancel**.
4. **Read the results.** Analysis has a **Workspace rules** tab, the detail analysis of a workspace's rules: its brief, each rule with its workflow and how far an agent has verified it (repositories judged, passing, failing, stale, outdated, not run, and the share of judged repositories that apply it), the findings per repository, and recent runs. An approved rule also appears in **Health** next to the fixed ones. If after mapping a repository nothing matches what the rule applies to, the agent **skips** it (shown as *Skipped: does not apply*, neither judged nor counted). Results are advice **made by an agent** and are never marked verified. A result is **stale** when the repository has had commits since, and **outdated** when the rule changed since; both count as unknown, as does a repository never run.

Rules, approvals and results stay on this machine, in Vyasa's data folder, never in a workspace or repository. Repository content is read by the agent you choose and sent to its model. The command line side is in `docs/cli-queries.md`.

## 7. What is not provided yet

- Google Sheets synchronization and GitHub or Bitbucket discovery (later phases).
- Refresh from a query: a query never scans; refresh is `vyasa scan` or the `scan.run` job.
- Related-project candidates derived from shared technologies, dependency ownership or duplicate flags: `project.related` reports only relations a profile declares.
- A staleness check of the report against the repository head, search over report text, and one report per checkout only.
- Dependencies are direct and from root manifests only: no transitive dependencies, lockfiles or nested manifests.
