# Design: be-workspace-rules

## Knowledge References

`knowledge/concepts/workspace-rules.md`, `untrusted-content.md`, `explicit-operations.md`, `freshness-and-staleness.md`, `field-ownership.md`; decisions `explicit-operations-are-separate-actions.md`, `cli-runtime-on-adhara-sutra.md`.

## Approach

- **Domain** `domain/rules.py`: the rule shape, id and size limits, `validate_rule`, the result contract and `sanitize_text`. Pure functions.
- **Files** `application/rules.py` (files, approval, runs and results in one module): read and write the OKF markdown in `<data>/rules/<workspace-key>/`, atomic writes (temp file and `os.replace`, as in `workspace_add`), hash of the bytes. Front matter lines are `key: <JSON value>` (valid YAML), parsed with `json.loads` per line: nothing is evaluated and no YAML dependency is added.
- **Approval** approval over `rule_approvals`: status = `approved` when the stored hash equals the file hash, so editing needs no extra bookkeeping.
- **Runs** runs over `rule_plans`, `rule_runs`, `rule_results`: plan computes counts from `analysis.list_repos` facts (selected repositories) and the latest fresh results; `start` creates queued runs in one transaction and marks the plan used; `next` promotes one queued run to running inside a transaction guarded by "no other running run for this root"; `submit` validates, stores the result and closes the run in one transaction; `cancel` marks queued and running runs cancelled.
- **Author runs** use the same table with `kind='author'` and no project; submit validates the answer as a rule, refuses an existing id, and saves it as a draft.
- **Adapters**: `operations.py` functions, `app.py` actions, `main.py` `rule` subcommands; capability `workspace_rules`. `rule task` renders plain text from the run and rule.
- **Results query**: one row per approved rule and repository of the workspace, joined to the latest submitted result, with `stale`, `outdated` computed on read from `last_activity_at`/commit time and the current hash.

## Crew, applicability and components

- A rule is a small crew: agents (role, goal, backstory) and ordered tasks each given to one agent, run by one interactive session that takes each persona in turn.
- `domain.rules.applies` matches `applies_to` against the repository's technologies, languages and primary language; plans skip, and results omit, repositories it does not match.
- `analysis.list_repos` components carry `technologies` (from the manifests that declared each technology); the evaluation task lists them for a repository with several components so the agent maps each separately before applying the rule.

## Skills

- A skill is `<data>/skills/<workspace-key>/<id>.md` (front matter lines of JSON values, like rules): instructions and a list of `{name, content}` files. The agent receives it embedded in its task text, so it needs no file access outside the repository; scripts are shown as text and never run by Vyasa.
- A rule's version is the hash of its file and the hashes of the skills its tasks use, so approval covers what the agent will actually be told.

## Decisions

- **Approval by hash, not by flag**: no state to keep in sync; an edit made by any means withdraws approval. Alternative (a status field in the file) rejected: an agent or editor could change the text and leave the flag.
- **Interactive agent, not headless**: the owner's decision (requirement section 3); the agent's own permission prompts stay visible. The UI opens the terminal; the backend never starts an agent.
- **Run id as the capability** and **one submission per run**: the agent needs no other credential and cannot rewrite history.
- **Plan then start**: consent is a recorded step with exact counts and agent, not a UI-only dialog, so any client gets the same safeguard.
- **Rules as OKF files, results in SQLite**: people and models read rules; results are cache-like and queried.

## Failure handling

A run never submitted stays `running` until cancelled or the next `next` call after cancel; it is never counted as a pass. A rule file that cannot be parsed is listed as `invalid` with a message and ignored by plans. Disk errors on save return `INTERNAL_ERROR` without a partial file.

## Security and performance

Answers are capped (64 KiB, 50 findings), sanitized, stored as data. No file is written in a repository. `rule.results` is one indexed query; plans read the facts already in the index.

## Verification

pytest: rule validation, save and hash, approval and edit withdrawal, plan counts and skips, start-needs-plan, one-at-a-time, submit validation and single submission, author draft, stale and outdated, unknown when never run, cancel; migration-chain test for `0019`; contract tests for each action; real-data check on a copy of the live data.
