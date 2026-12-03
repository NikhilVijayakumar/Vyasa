# Interface and Data Contract: be-workspace-rules

- **OpenSpec Change ID:** `be-workspace-rules`
- **Related:** `proposal.md`, `specs/workspace-rules/spec.md`, `design.md`

## 1. Interface Surface

All actions take a configured workspace `root`. Capability `workspace_rules: 1`. Every result is the usual envelope.

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `rule.list` | `vyasa rule list --root R` | `root` | `rules[]`: `id, title, severity, applies_to[], agents[{id, role, goal, backstory}], tasks[{title, description, agent, skills[]}], hash, status (draft/approved), approved_at` | `INVALID_INPUT` |
| `rule.get` | `vyasa rule get --root R --id I` | `root, id` | one rule with steps and `hash` | `INVALID_INPUT` |
| `rule.save` | `vyasa rule save --root R --file F` | `root, rule{...}` | `{id, hash, status}` | `INVALID_INPUT` |
| `rule.delete` | `vyasa rule delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` |
| `rule.approve` | `vyasa rule approve --root R --id I --hash H` | `root, id, hash` | `{id, hash, approved_at}` | `INVALID_INPUT` |
| `rule.author.start` | `vyasa rule author --root R --description T [--agent A]` | `root, description (1 to 2000), agent?` | `{run_id}` (kind `author`, state `running`) | `INVALID_INPUT` |
| `workspace.set_profile` | `vyasa workspace set-profile --root R [--focus T] [--look-for T] [--agent A]...` | `root, focus, look_for, agents[]` | `{root, focus, look_for, agents}` (also returned by `workspace.list`) | `INVALID_INPUT`; capability `workspace_profile: 1` |
| `skill.list` / `skill.get` / `skill.save` / `skill.delete` | `vyasa skill list|get|save|delete --root R [--id I] [--file F or -]` | `root`, `id` or `skill{id, title, description, instructions, resources[{name, content}]}` | list: `skills[]` with files and `hash`; save: `{id, hash, used_by[]}`; delete: `{id}` | `INVALID_INPUT` (also: skill used by a rule); capability `workspace_skills: 1` |
| `rule.run.plan` | `vyasa rule plan --root R --rule I... [--project P...] --agent A` | `root, rule_ids[], project_ids[]?, agent` | `{plan_id, agent, rules, repositories, runs, skipped_fresh, not_applicable}`; runs only for applicable repositories | `INVALID_INPUT`, `RULE_NOT_APPROVED` |
| `rule.run.start` | `vyasa rule start --plan P` | `plan_id` | `{queued}` | `INVALID_INPUT` |
| `rule.run.next` | `vyasa rule next --root R` | `root` | the running run (`run_id, rule_id, project_id, checkout_folder, agent`) or `null` (under `run`); promotes the next queued run when none is running | `INVALID_INPUT` |
| `rule.run.cancel` | `vyasa rule cancel --root R` | `root` | `{cancelled}` | `INVALID_INPUT` |
| `rule.run.list` | `vyasa rule runs --root R` | `root, limit (1 to 500, default 100)` | runs with state, rule, project, times | `INVALID_INPUT` |
| `rule task` | `vyasa rule task RUN` | run id | text: rule, steps, folder, result contract; for `author` runs the description and the rule format | `INVALID_INPUT` |
| `rule submit` | `vyasa rule submit RUN [--file F]` (stdin when no file) | JSON answer; verdict `pass`, `fail`, `unknown` or `skipped` (the rule does not apply) | `{run_id, state: submitted}` | `INVALID_INPUT`, `RUN_CLOSED` |
| `rule.results` | `vyasa rule results --root R [--rule I] [--project P]` | filters | rows `{rule_id, project_id, verdict, score, findings[], source:"agent", rule_hash, submitted_at, agent, stale, outdated}`; one row per approved rule and repository the rule applies to, `unknown` when never run | `INVALID_INPUT` |

`rule save --file -` reads the rule from standard input (256 KiB at most). `rule task` and `rule submit` take only a run id. `rule task` for a run that is not `running` fails with `RUN_CLOSED`.

## 2. Error Model

`INVALID_INPUT` (message names the field), `RULE_NOT_APPROVED` (names the rule), `RUN_CLOSED` (run not running). No error carries a path or repository content. All are safe to show.

## 3. Trust Boundary

Rule files and the description are written by the owner (or drafted by an agent and approved by the owner) and are trusted only after approval. A submission is **untrusted data**: parsed as JSON with size caps (64 KiB total), validated, text sanitized, stored as data and never executed or merged into a rule, a fact or a tool description. The run id is a random 128-bit value that acts as the capability to read one task and submit one answer. The folder given to the agent comes from the index (project checkouts), never from the caller. Nothing is written into a workspace or repository; everything is machine-local.

## 4. Data Model

Files: `<data>/rules/<workspace-key>/<rule-id>.md` (`workspace-key` = first 12 hex of SHA-256 of the normalized root; the readable root is in the front matter). Hash = SHA-256 of the file bytes.

Migration `0019_workspace_rules.sql`:

| Table | Fields |
|---|---|
| `rule_approvals` | `root TEXT, rule_id TEXT, rule_hash TEXT NOT NULL, approved_at TEXT NOT NULL`, primary key `(root, rule_id)` |
| `rule_plans` | `plan_id TEXT PRIMARY KEY, root TEXT, agent TEXT, payload TEXT, created_at TEXT, used INTEGER DEFAULT 0` |
| `rule_runs` | `run_id TEXT PRIMARY KEY, kind TEXT CHECK (kind IN ('evaluate','author')), root TEXT, rule_id TEXT, rule_hash TEXT, project_id TEXT, agent TEXT, description TEXT (author runs), state TEXT CHECK (state IN ('queued','running','submitted','cancelled')), created_at TEXT, started_at TEXT, submitted_at TEXT` |
| `workspace_profiles` (migration `0020_workspace_profiles.sql`) | `root TEXT PRIMARY KEY, focus TEXT NOT NULL DEFAULT '', look_for TEXT NOT NULL DEFAULT '', agents TEXT NOT NULL DEFAULT '[]'` (JSON list) |
| `rule_results` | `run_id TEXT PRIMARY KEY REFERENCES rule_runs, verdict TEXT CHECK (verdict IN ('pass','fail','unknown')), score INTEGER CHECK (score BETWEEN 0 AND 100), findings TEXT NOT NULL` (bounded JSON) |

Invariants: a run has at most one result; a result exists only for a `submitted` evaluate run; at most one `running` evaluate run per root (an author run is separate). Stale = project's last activity later than `submitted_at`; outdated = `rule_hash` differs from the current approved hash.

## 5. Migration and Compatibility

Additive tables; no existing field changes; older indexes simply have no rules. Reads below schema 19 report no rules and the capability absent. Rollout: backend first, then `ui-workspace-rules`. Rollback: the tables and `<data>/rules/` can be deleted without effect on anything else.

## 6. Open Questions

None.
