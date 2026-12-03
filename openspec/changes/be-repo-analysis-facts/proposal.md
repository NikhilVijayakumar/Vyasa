# Change Proposal: be-repo-analysis-facts

- **Change ID:** `be-repo-analysis-facts` — branch `feature/be-repo-analysis-facts` (roadmap phase P1)
- **Requirement package:** `docs/requirements/repo-analysis/requirement.md` (draft; grill pending, recommendations used)

## Why

The desktop Analysis area can only list projects and show agent usage. To judge a whole workspace (what is empty, undocumented, idle, local-only, unspecified) it needs one consistent set of facts per project. Most are already indexed; two are missing: whether a repository carries a knowledge bundle (OKF), and when it last saw Git activity. Counts and charts must all come from the same rows, so the backend serves those rows once.

## What Changes

- **project-markers** (modified): a new marker `knowledge` for a root `knowledge/` directory that holds a `profile.json`, detected from names only. Migration `0015` allows the new marker value.
- **git-activity** (new): a bounded, read-only reader of `.git/logs/HEAD` gives the last commit time and the last activity time of a checkout; Git is never run. Stored on the checkout observation with a status. Migration `0015`.
- **repo-analysis-facts** (new): action `analysis.repos` and CLI `vyasa query analysis` return one flat fact row per project, paged, accepting the `project.search` filters. Capability `repo_analysis`.
- The project-filter clauses of `search_projects` move to one shared builder used by search and by analysis (no behaviour change for search).
- Excluded: any UI (change `ui-analysis-dashboard`), health rules and scoring (UI side, computed from these rows), agent analyses, Git history beyond the last times, branch or dirty state.

## Knowledge References

- `knowledge/concepts/repository-analysis-facts.md` (new)
- `knowledge/concepts/evidence-and-provenance.md`, `deterministic-extraction.md`, `untrusted-content.md`, `freshness-and-staleness.md`, `explicit-operations.md`

## Risks

- A reflog exists only for local history: a fresh clone has no commit entries, so commit time is null (stated, not guessed).
- Existing indexes have no knowledge or git observations until rescanned: those facts are unknown until then.
- Rebuilding `checkout_markers` (to widen its allowed values) touches stored markers: copied row for row inside the migration transaction, with the usual pre-migration backup.

## Open Questions

- Organization from a remote identity (`host/owner/name`): all path segments but the last. Assumed; self-hosted nested groups keep their full group path.
