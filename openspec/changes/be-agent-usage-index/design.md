# Design: be-agent-usage-index

## Knowledge References

`knowledge/concepts/agent-token-usage.md`, `untrusted-content.md`, `explicit-operations.md`, `local-first.md`.

## Approach

Follows the existing layers.
- `domain/usage.py`: `UsageFact` dataclass and normalization helpers (pure).
- `adapters/agents/{claude,codex,opencode}.py`: each yields `UsageFact`s from one source and counts skipped records. Streams line by line with a bounded line length; OpenCode via `sqlite3` URI `mode=ro`. No other module touches log files.
- `adapters/sqlite/usage.py`: replace-source transaction, attribution update, grouped query SQL (fixed strings, bound values).
- `application/usage.py`: refresh orchestration (stat each source, skip unchanged), pricing (`data/pricing.json`, longest model-prefix match, loaded once), query and summary shaping, and the project-filter reuse: the `where` builder of `search_projects` is factored into a function returning a project-id subquery, used by both.
- `application/operations.py` / `adapters/runtime/app.py` / CLI: `usage_refresh`, `usage_summary`, `usage_query`; capability `agent_usage`.

## Decisions

- **Grain is session × day × model**, not per message: gives exact day and model grouping with small storage. (Refines the "session-level" wording of the requirement draft.)
- **Attribution stored, recomputed each refresh**: one pass over distinct folders against `checkouts.path_key`, longest prefix wins, so new checkouts claim old usage.
- **Plain action, not a job**: incremental refresh keeps it short; ponytail ceiling — a very large first read blocks the call; move to the existing `scan`-style job if it measures slow.
- **Estimated cost at query time** so editing `pricing.json` needs no re-read.

## Failure handling

Unreadable source → agent `unavailable`; bad record → skipped and counted; transaction failure leaves the previous facts for that source.

## Security and performance

Read-only inputs, bounded line and record counts, no log text or folders returned. Indexes on `project_id` and `day`; queries aggregate in SQL.

## Verification

pytest with fixture logs per agent (including duplicates, cumulative Codex totals, malformed lines), migration chain test, contract tests for the three actions, attribution and unmapped cases, pricing fallback.
