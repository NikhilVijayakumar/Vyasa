# Interface and Data Contract: be-repo-analysis-facts

- **OpenSpec Change ID:** `be-repo-analysis-facts`
- **Proposing team:** be
- **Related:** `proposal.md`, `specs/`, `design.md`

## 1. Purpose

One new read-only action over the local index, with a CLI twin, plus two new stored facts (a marker and Git activity). Capability `repo_analysis: 1`.

## 2. Scope

In: `analysis.repos`, `vyasa query analysis`, the `knowledge` marker, Git activity on observations, migration `0015`. Out: UI, rules and health scoring, agent workflows.

## 3. Interface Surface

| Operation | Kind | Access | Input | Success output | Errors |
|---|---|---|---|---|---|
| `analysis.repos` | action (read) | Index only | optional project filters (`query,state,provider,identity_status,language,language_status,documentation_only,has_code,has_documentation,marker,marker_state,technology,workspace,activity`), `limit` 1–500 (default 200), `cursor` | `repos` (rows below), `page {limit, next_cursor, has_more}`, shared `meta` | `INVALID_INPUT`, `INVALID_CURSOR`, `INDEX_UNAVAILABLE` |
| `vyasa query analysis [--limit N] [--cursor C] [--workspace ROOT]` | CLI | same | same subset | same JSON | same |

Row:

| Field | Type | Meaning |
|---|---|---|
| `project_id`, `display_name` | string | identity |
| `state` | `active\|missing\|inaccessible` | project state |
| `activity` | `active\|inactive\|unknown` | the owner's mark |
| `identity_status` | string | as `project.search` |
| `has_open_candidates` | bool | an open review candidate exists |
| `workspace` | string\|null | root of the primary checkout |
| `provider`, `host` | string\|null | origin (`none` provider when no remote) |
| `organization`, `repo_name` | string\|null | from the remote identity |
| `checkouts_active` | int | number of active checkouts |
| `counts` | `{code, documentation, other, status}` | ints or null; status `complete\|partial\|failed\|unknown` |
| `languages` | string[] | labels |
| `technologies` | string[] | technology keys |
| `markers` | object | `readme, docs, agent_instructions, openspec_directory, openspec_config, openspec_specs, openspec_changes, tests, knowledge`: `true\|false\|null` |
| `last_commit_at`, `last_activity_at` | ISO time\|null | from the reflog |
| `git_status` | `observed\|none\|unavailable\|unknown` | git assessment |
| `has_report`, `has_profile` | bool | a report was indexed; a valid profile was read |

`workspace` is a configured workspace root (already returned by `workspace.list`); no checkout path is returned.

## 4. Error Model

| Condition | Code | Safe to show |
|---|---|---|
| Bad filter value, `limit`, unknown field | `INVALID_INPUT` | Yes |
| Cursor not issued by this server | `INVALID_CURSOR` | Yes |
| No index | `INDEX_UNAVAILABLE` ("The index is not available. Run a scan first.") | Yes |

Errors never contain paths or log content.

## 5. Trust Boundary

Marker detection uses names only. The Git reader opens one file, `.git/logs/HEAD`, only when `.git` is a real directory (not a link or pointer file) and `logs/HEAD` is a regular file; reads at most the last 64 KiB as text; never runs Git; ignores malformed lines. Reflog text (names, emails, messages) is untrusted and only timestamps and the leading word of the message are used; nothing else is stored or returned. All facts are machine-local, stored only in Vyasa's own data folder, and not synchronized. Nothing is written into a repository.

## 6. Data Model

Migration `0015_repo_analysis.sql`:
- Rebuild `checkout_markers` with `marker` allowed values extended by `'knowledge'` (rows copied one for one; same primary key and index).
- `language_observations` gains `git_status TEXT CHECK (git_status IS NULL OR git_status IN ('observed','none','unavailable'))`, `last_commit_at TEXT`, `last_activity_at TEXT`. NULL status means not assessed, never "none". Times are non-null only when status is `observed`.

## 7. Migration and Compatibility

Forward-only and additive for clients. Existing observations keep NULL git assessment and have no `knowledge` row, so those facts read as unknown until the next scan of the checkout. Old clients ignore the action and fields. Rollout: backend first, then the dashboard UI.

## 8. Traceability

`knowledge` marker → project-markers (modified); reflog reading and storage → git-activity; row, three-valued markers, organization, filters, paging, locality → repo-analysis-facts.

## 9. Open Questions

None blocking.
