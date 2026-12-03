# Design: be-repo-analysis-facts

## Knowledge References

`knowledge/concepts/repository-analysis-facts.md`, `deterministic-extraction.md`, `untrusted-content.md`, `evidence-and-provenance.md`.

## Approach

- **Marker**: `data/markers.json` gains `knowledge: {directory: "knowledge", profile: "profile.json"}`; `domain/markers.py` adds `KNOWLEDGE`, a rule field and a check on the walked file list (`knowledge/profile.json` at the root, case-folded like the OpenSpec rules); the rules version becomes 2 so earlier observations are known to be older. `MARKERS` grows to nine.
- **Git activity**: `adapters/filesystem/git_activity.py` (`read_activity(directory) -> (status, last_commit_at, last_activity_at)`), modelled on `git_config.read_remote`: real directory only, no links, regular file, last 64 KiB, split lines, parse `<old> <new> <name> <email> <epoch> <tz>\t<message>` defensively. Called where a checkout is scanned (`application/indexing/scan.py`), carried in the outcome, stored by `_store_languages`.
- **Migration `0015`** as in the contract. `checkout_markers` is a child table with no dependants, so the ordinary migration transaction suffices (no special case in `_apply`).
- **Reads never migrate** the index, so `analysis.repos` reads git columns only when the schema is at least 15 and otherwise reports git as unknown; usage reads do the same below schema 14.
- **Facts query**: `application/analysis.py` `list_repos(connection, **filters, limit, cursor)`. The project-filter clauses of `search_projects` move to a `_project_filter(...) -> (where, args)` helper used by search and analysis, so "same filters, same projects" holds by construction. Rows join the primary active checkout (lowest `path_key`) with its current observation; languages, technologies and markers come from subqueries per page; rows are shaped in Python (organization and name split, three-valued markers). The cursor is the existing `(name_key, project_id)` encoding.
- **Surface**: `operations.analysis_repos`, runtime action `analysis.repos`, CLI `query analysis`, capability `repo_analysis`.

## Decisions

- **One flat row per project, aggregation in the client.** Alternative: a server-side group-by per chart. Rejected: many contracts, and charts could disagree with the lists they open. Ceiling: a very large portfolio pages through several calls (500 per page).
- **Reflog, not `git log`**: running Git on an untrusted repository can execute configured programs. Cost: only local history is known; stated by `git_status` and a null commit time.
- **Primary checkout facts** for projects with several checkouts, with the count shown, instead of merging checkouts (merging would hide which one the facts describe).
- **Rules version 2** so `marker_state not_detected` stays correct: an observation assessed under version 1 cannot claim the absence of `knowledge`; the query treats an older markers version as unknown for markers it did not know.

## Failure handling

A reader failure gives status `unavailable` for that checkout and never stops a scan. A failed observation stores no git assessment.

## Security and performance

Read-only, bounded (64 KiB, one file), no process execution, no paths returned, nothing written to repositories. One query per page; indexes already exist on `checkouts` and observations.

## Verification

pytest: reflog parsing (commit, amend, merge, clone-only, malformed, large, link, pointer file, missing), marker rules (root, nested, no profile), migration chain and preservation of `checkout_markers` rows, row shape, three-valued markers, organization split, filter parity with `project.search`, paging, validation, no paths in output, runtime and CLI parity.
