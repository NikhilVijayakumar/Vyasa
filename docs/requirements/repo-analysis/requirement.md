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

## 3. Agent analyses

Modelled on ChitraKathaSutra (operations → agent tasks → skills → commands → report):

- **Analysis kind** (the operation): `security`, `code`, `documentation`, `ui`, `knowledge` (OKF and OpenSpec conformance). Each is a definition: id, title, when it applies (for example `ui` only when a UI technology is detected), ordered **agent tasks**, and the report schema.
- **Agent task**: one step with its own detailed instruction, the **skill** it follows, and the facts it starts from (`project.context`).
- **Skill**: `skills/analysis/<kind>/SKILL.md`, the detailed workflow and checks (the repo's skill convention, source of truth in Vyasa's `skills/`).
- **Report cache**, written by the agent inside the analysed repository and **git-ignored without touching tracked files** (an entry in `.git/info/exclude`):
  - `.vyasa/analysis/<kind>/PROMPT.md` — the rendered workflow for this run (written by Vyasa, from fixed templates)
  - `.vyasa/analysis/<kind>/report.md` — the readable report
  - `.vyasa/analysis/<kind>/findings.json` — `{kind, agent, run_at, repo_state, verdict, score, findings: [{id, severity, title, location, evidence, recommendation}]}`
- Vyasa **indexes `findings.json`** on scan (bounded; untrusted data like the project report): counts by severity, run time, agent, and staleness against later git activity. This feeds Overview and the Agent analysis tab.
- **Running** (owner's decision): from the Analysis area, choose a **repository or a whole workspace** (or the current filter), the **analysis kind(s)** and the **agent harness** (Claude Code, Codex, OpenCode, Antigravity: the installed ones). Vyasa opens the agent in the repo folder in a **terminal inside the Analysis tab** so the owner sees it, then types one short fixed line ("read and follow `.vyasa/analysis/<kind>/PROMPT.md`") and submits it. A workspace run is a **queue** (one repo at a time by default, cancellable, each repo its own terminal tab). The agent's own permission prompts stay visible and are never auto-approved by Vyasa.
- Safety: the typed line, the prompt file and every path come from Vyasa's fixed templates and the backend, never from repository content or renderer input; the prompt tells the agent to write only under `.vyasa/analysis/` and nothing else. Token cost of runs appears in the Usage tab by repository.

### Sample finding report (shape)

```json
{ "kind": "security", "agent": "claude", "run_at": "2026-12-03T10:00:00Z", "verdict": "attention", "score": 72,
  "findings": [ { "id": "SEC-001", "severity": "high", "title": "Hard-coded token in config",
                  "location": "config/settings.py:14", "evidence": "TOKEN = 'ghp_…' (redacted)",
                  "recommendation": "Move to an environment variable and rotate the token." } ] }
```

## 4. Delivery (OpenSpec changes, in order)

0. Done: removed the duplicate "Token usage" nav item (`e4f341c`).
1. `be-repo-analysis-facts` — OKF/knowledge marker; git-activity detector; `analysis.repos` (one flat fact row per repo, paged); capability `repo_analysis`. The UI aggregates the rows with pure, tested functions (one source for chart, table and drill-down).
2. `ui-analysis-dashboard` — the tabs Overview, Health, Technology, Origin, Practices, Activity, Workspace; Usage becomes a tab; Technologies and Spec-driven pages removed; shared filters.
3. `be-agent-analysis` — kind registry, skills (security, code, documentation, ui, knowledge), prompt rendering, findings indexing, `analysis.findings`.
4. `ui-agent-analysis` — Agent analysis tab: pick kind, agent harness and scope; embedded terminal; queue; reports and findings; roll-up to Overview.

Changes 1–2 are useful alone and come first; 3–4 follow.

## 5. Open decisions (for the grill)

| Decision | Recommended direction |
|---|---|
| Git activity source | `.git` reflog time of HEAD; no `git` execution on repositories |
| Prompt delivery | `PROMPT.md` in the repo plus one typed line (avoids pasting long text into a terminal) |
| Git-ignore | `.git/info/exclude` entry, never a tracked `.gitignore` edit |
| Workspace run concurrency | one repo at a time; raise later |
| Health score | share of applicable passed checks, equal weights, breakdown shown |
| Branching | merge `feature/workspace-analysis-token-usage` to `develop` first, then one feature branch per change |
