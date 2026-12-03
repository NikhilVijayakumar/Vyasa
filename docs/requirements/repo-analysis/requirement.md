# Requirement: Repository Analysis Dashboard and Agent Analyses

- **Package:** `docs/requirements/repo-analysis/`
- **Status:** Draft — owner answered the planning questions on 2026-12-03; grill pending; FR ids not assigned
- **Roadmap phase:** P1
- **Relates to:** `docs/requirements/workspace-analysis/` (agent usage, already built)

## Intent

Analysis today shows partial lists and two unwired pages (Technologies, Spec-driven). The owner wants to look at the **whole workspace** and see what needs action, from several angles, with a dashboard overview and detailed analyses good enough to decide on. Beyond what Vyasa can observe deterministically, the owner wants coding agents to analyse repositories (security, code, UI, documentation, knowledge/OpenSpec), chosen per repository or per workspace, run from the Analysis area, with results cached in the repository (git-ignored) and rolled up in the dashboard.

## 1. Data we have, and what is missing

| Available in the index | Use |
|---|---|
| Checkout state (active / missing / inaccessible), identity status, review flags | health, "needs a decision" |
| Owner's Active / Inactive mark (unmarked = unknown) | activity |
| Workspace root, remote provider, host, remote identity (owner/org + name) | by workspace, by origin, by organization |
| File counts code / documentation / other, with complete / partial / failed status | empty repo, no docs, no code |
| Languages, technologies and frameworks | by technology |
| Markers: README, docs, agent instructions, OpenSpec (directory, config, specs, changes), tests | practices adoption |
| Manifests and dependencies, declared profile, project report sections | detail |
| Agent token usage by repository (built) | usage perspective, cost of analyses |

| Missing | Plan |
|---|---|
| **OKF / knowledge** detection | new marker: a `knowledge/` folder (with `profile.json` / OKF version) |
| **Git activity** (owner asked: mark *and* git commit) | new detector: the time of the last git activity read from `.git` files (reflog time of HEAD), no `git` program is run on an untrusted repository (config can execute commands). Labelled "last git activity", not "last commit" |
| Quality findings (security, code, UI, documentation) | cannot be observed deterministically: produced by agents (section 3) |

## 2. Deterministic analysis (dashboard and detail)

One **Analysis** area, one filter panel (already built), top tabs:

| Tab | What it shows |
|---|---|
| **Overview** | Dashboard: repos total; active / inactive / unknown; health score; **needs-action count** with the top issues; practices adoption bars (README, docs, tests, agent instructions, OpenSpec, OKF); top technologies; origin split; usage and agent-analysis roll-up. Every number opens the matching repo list |
| **Health** | Issue catalogue below: count per issue, severity, chart, and the list of repos with that issue and the suggested action |
| **Technology** | by technology, language, framework: repos, code files, active share |
| **Origin** | by provider, host, organization/owner; local-only repos (no remote backup) |
| **Practices** | matrix of repos × README, docs, tests, agent instructions, OpenSpec, OKF; adoption by workspace and technology |
| **Activity** | owner mark × last git activity: active and recent, active but idle, inactive but recent, unmarked |
| **Workspace** | per workspace health and size |
| **Usage** | agent token usage (built) |
| **Agent analysis** | section 3 |

**Issue catalogue** (each is a deterministic rule over indexed facts, with severity and the action it asks for):
- Needs action: empty repo (complete count, no code and no documentation); checkout missing or inaccessible; identity needs review; scan count failed or partial.
- Needs attention: code without documentation; no README; code without tests; no agent instructions; local only (no remote); marked active but no git activity for 90 days; marked inactive but recent git activity; unmarked activity (needs a decision).
- Info: documentation only (no code); no OpenSpec; no OKF/knowledge.
A repo's **health** is the share of applicable checks it passes (shown with its breakdown, never a hidden formula). Unknown (not counted, partial) is shown as unknown, never as a pass or a fail.

Deliberately dropped: the "Technologies" and "Spec-driven" list pages (replaced by the tabs above; "Spec-driven" becomes the OpenSpec / OKF columns of Practices).

## 3. Workspace rules (replaces generic agent analyses)

Owner's decisions (2026-12-03): analysis is driven by **rules chosen per workspace**, not by generic agent analyses; each rule that needs judgement has a **workflow of agent, task and skill** like ChitraKathaSutra; and **everything Vyasa generates stays in Vyasa's own data folder** (the `data` folder of the installation, `data_directory()`), never inside a workspace or repository, so nobody deletes it by accident.

- **Rule**: id, title, severity, what it applies to (a filter such as "has a UI technology"), and how it is checked:
  - **facts rule**: evaluated by Vyasa from the indexed facts (section 2). The issue catalogue of section 2 is the starter set.
  - **workflow rule**: judged by a coding agent following a workflow: ordered **agent tasks**, each with its detailed instruction and the **skill** it follows. Starter rules: security, code quality, documentation, UI, knowledge/OpenSpec conformance.
- **Rule set per workspace**: a workspace enables the rules it wants, with optional severity and parameter overrides (for example the idle-days limit). Evaluating a workspace gives every repository a result per rule: `pass`, `fail` or `unknown`, with evidence; the dashboard rolls results up by rule, repository, technology and origin.
- **Where things live** (all under the data folder):
  - Rule definitions: OKF markdown (`type: Rule`, frontmatter plus the workflow text and skill instructions) under `<data>/rules/`, readable by people and models; a bundled starter pack is copied in on first use and can be edited.
  - Results, runs and findings: SQLite (the index database), the cache; a readable OKF report per run under `<data>/analysis/`, rebuildable from the database.
  - Nothing is written into a workspace or repository.
- **Running a workflow rule**: from the Analysis area choose rule(s), a repository or a whole workspace (or the current filter) and the **agent harness** (Claude Code, Codex, OpenCode, Antigravity: the installed ones). Vyasa opens the agent in the repository folder in a terminal **inside the Analysis tab** and types one short fixed line that tells the agent to fetch its task and to hand back the result **through the Vyasa command line** (`vyasa rule task <run>` prints the workflow; `vyasa rule submit <run>` takes the findings), so the agent writes nothing in the repository. A workspace run is a queue, one repository at a time, cancellable. The agent's own permission prompts stay visible and are never auto-approved.
- **Results contract** (submitted by the agent, stored by Vyasa): verdict (`pass`, `fail`, `unknown`), score, and findings `{id, severity, title, location, evidence, recommendation}`. Submissions are untrusted data: bounded, validated, tied to one run id.
- A result is **stale** when the repository saw Git activity after the run.

## 3a. Refinements after first use (2026-12-03)

Owner feedback on the first dashboard, against the real index (64 repositories, none marked active or inactive, 36 with a detected technology, 58 with a language):

1. **"Activity not marked" is noise and unexplained.** It fails for every repository because the owner has never set the Active / Inactive mark and Vyasa does not guess. It is a decision to make, not a health problem: it leaves the health score, says what it is, and offers a suggestion from git activity (active when committed in the last 30 days, inactive after 180) with one-click marking.
2. **Health is hard to follow and track.** The whole row must open the repositories (not only the number), and each repository in the list must say *why* it is listed ("no commit for 214 days", "no tests folder or test files found").
3. **Technology should be the stack.** Show the framework or engine (Electron, FastAPI, React, Godot, Unreal) and fall back to the main language (Python, TypeScript, Rust); libraries and tools (pydantic, pytest, vite) are a separate view. Detection today reads only the dependencies of manifests (`pyproject.toml`, `package.json`, `Cargo.toml`, `go.mod`) against a catalogue of 44 technologies in four ecosystems; languages come from file extensions. There is no Electron, desktop, mobile or game engine entry. Engines are recognised by their project files (`project.godot`, `*.uproject`, Unity `ProjectSettings/ProjectVersion.txt`) from file names only, plus dependencies where they exist (`bevy`, `pygame`).
4. **More practices:** end-to-end tests (as well as unit tests), and for repositories with a UI, whether UI mockups exist.

Delivery: `be-stack-and-practice-detection` (catalogue, project files, GDScript, `e2e_tests` and `ui_mockups` markers, primary language in the facts) then `ui-dashboard-refinements`. They come before workspace rules, whose rules would otherwise judge on thin facts.

## 3b. Activity from evidence (owner decision 2026-12-03)

Active or inactive is no longer something the owner has to mark. Vyasa decides from evidence: the **last git commit** and the **last file change** in the repository (the newest modification time among its files, outside excluded folders). A repository with evidence newer than the **workspace's activity window** is *active*, otherwise *inactive*; with no evidence at all it is *unknown*. The window is a **workspace setting in days, default 14 (two weeks)**, kept in Vyasa's own data. The owner's mark remains as an **override**: when set it wins, and it can be cleared to return to the automatic answer. Every figure, filter and rule uses this *effective* activity. The earlier "decide active or inactive" list and its suggestions are replaced by this.

Consequences: the rules "marked active but idle" and "marked inactive but recently active" compare the owner's override with the evidence and use the workspace window instead of fixed 90 and 30 days; "activity not decided" disappears; the Activity tab shows the automatic result, the overrides and where they disagree with the evidence.

## 3c. Workspace rules: authoring, approval and consent (owner decision 2026-12-03)

The owner wants each workspace to carry **extra rules judged by agents**, set up with an agent's help:

- **Authoring**: the owner describes a rule; a coding agent drafts its prompt and workflow (ordered steps, each an agent task and a skill). The draft is handed back through the Vyasa command line like any run and is saved as a *draft*.
- **Visual review and approval**: the UI draws the workflow as a step graph. The owner edits and then **approves**. Approval is for one exact version: any edit withdraws it. Only approved rules can run.
- **Evaluation**: once approved, every repository of the workspace (or a chosen subset) is evaluated against the rule by the chosen agent, and the results sit next to the built-in rules in the dashboard.
- **Consent**: a run is planned first (repositories × rules, the agent, how many would be skipped as fresh) and starts only on confirmation; it runs one repository at a time and can be cancelled. Agent permission prompts stay visible.
- **Workspace brief** (owner, 2026-12-03): each workspace records what it is focused on, what to look at and why, and the agents it needs; agents read it with every rule task, and the owner can open an agent terminal at the workspace folder to talk rules and workflows through.
- Delivery: sections 3 and 4 items 3 and 4 are delivered together as `be-workspace-rules` (rule files, approval, plan and runs, `vyasa rule task|submit`, results, staleness), then `ui-workspace-rules`. Moving the built-in facts rules from the UI to the backend is deferred; built-in rules keep running in the dashboard unchanged.

## 4. Delivery (OpenSpec changes, in order)

0. Done: removed the duplicate "Token usage" nav item (`e4f341c`).
1. `be-repo-analysis-facts` — knowledge/OKF marker; git-activity detector; `analysis.repos` (one flat fact row per repository, paged); capability `repo_analysis`.
2. `ui-analysis-dashboard` — tabs Overview, Health, Technology, Origin, Practices, Activity, Workspace, Usage; Technologies and Spec-driven pages removed; shared filters. Health initially computed from the facts rows; becomes rule results after change 3.
3. `be-workspace-rules` — rule format (OKF in the data folder), starter facts rules, per-workspace rule sets, evaluation and result storage, `rule.*` actions.
4. `be-rule-workflows` — workflow rules: runs, `vyasa rule task|submit`, starter workflow rules and skills, OKF reports, staleness.
5. `ui-workspace-rules` — rule management per workspace, rule results in the dashboard, Rules tab with runs and the in-tab terminal.

## 5. Open decisions (for the grill)

| Decision | Recommended direction |
|---|---|
| Git activity source | `.git` reflog times; no `git` execution on repositories |
| Rule storage | OKF markdown in `<data>/rules/<workspace-key>/`; `workspace-key` is a short stable hash of the workspace root with the readable name in the file |
| Results storage | SQLite tables in the index database (cache); OKF report per run in `<data>/analysis/`, rebuildable |
| Agent hand-back | through `vyasa rule submit` (no writes in repositories); the typed line carries the launcher path |
| Workspace run concurrency | one repository at a time; raise later |
| Health score | share of applicable passed rules, equal weights, breakdown shown |
| Branching | merge `feature/workspace-analysis-token-usage` to `develop` first, then one feature branch per change |
