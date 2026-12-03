# Interface and Data Contract: be-find-related-projects

Status: Draft. This is a proposed contract for review and implementation planning.
It covers the `project.related` action only; no new command, schema migration, or stored data changes.

## CLI action

`project.related(project_id, relationship_types=None, limit=10, cursor=None)` — read-only; the payload carries the same names.

| Parameter | Type | Meaning |
|---|---|---|
| `project_id` | string, required | An opaque project identifier from `search_projects` |
| `relationship_types` | string or string array, optional | One or more of `depends_on`, `used_by`, `related_project`; case-sensitive |
| `limit` | integer, optional | 1 to 100, default 10 |
| `cursor` | string, optional | A `next_cursor` from a previous call |

The action reads the profile that the profile view selects for the project: an active checkout first, a readable
profile before an unreadable one, then the earliest seen. It reports only confirmed, declared relationships.

## Result

A successful call returns one versioned JSON object:

```json
{
  "schema_version": "1",
  "data": {
    "project_id": "e620f8eda2274e9397a3f7430f22c012",
    "relationships": [
      {
        "project_id": "d51956ed4db142afad5357112bb721fa",
        "display_name": "ledger",
        "relationship_type": "depends_on",
        "relationship_status": "confirmed",
        "rule_id": "declared_in_profile",
        "evidence_refs": ["profile.related_projects"],
        "observed_at": "2026-10-30T20:14:34.631477+00:00"
      }
    ],
    "unresolved": [
      {
        "identity": "github.com/acme/absent",
        "relationship_type": "depends_on",
        "reason": "not_indexed"
      }
    ],
    "page": {"limit": 10, "next_cursor": null, "has_more": false}
  },
  "meta": {"generated_at": "2026-10-31T09:00:00+00:00", "index_version": 12, "freshness": "current"}
}
```

- `relationships` is deduplicated by target project and relationship type, ordered by case-insensitive display
  name, then project identifier, then relationship type.
- `relationship_type` maps the declared value: `depends_on` and `used_by` are returned as declared; `related`
  (schema 1) and every `project.relationships.related_project_ids` label (schema 2) are returned as
  `related_project`.
- `evidence_refs` names the declaring field: `profile.related_projects` or
  `profile.project.relationships.related_project_ids`.
- `observed_at` is the profile read time recorded by the scan that indexed it.
- `unresolved` reports declarations that match no indexed project (`reason: "not_indexed"`) or more than one
  (`reason: "ambiguous"`); it is ordered by identity, then relationship type, and is not paginated.
- A project that resolves to the queried project is omitted from both lists.
- `next_cursor` is opaque and is returned only when more relationships exist. Passing it back returns the next page.

## Failures

| Condition | Code |
|---|---|
| Blank, non-string, or oversized `project_id` | `INVALID_INPUT` |
| Identifier matches no project | `PROJECT_NOT_FOUND` |
| `relationship_types` is not a string or string array, or names an unknown type | `INVALID_INPUT`, listing `depends_on, used_by, related_project` |
| `limit` is not an integer from 1 to 100 | `INVALID_INPUT` |
| `cursor` was not issued by this server | `INVALID_CURSOR` |
| The index does not exist | `INDEX_UNAVAILABLE` |

Failures are returned as `{"error": {"code": ..., "message": ...}}` with `is_error` set, never as a protocol error.
No failure creates or modifies the index, and no result contains a filesystem path.

## Not in this contract

- Candidate relationships (`include_candidates`), the planned `technologies` filter, ranking scores, and any
  relationship derived from dependencies, shared technologies, or duplicate review flags.
- Any change to `project.get`, profiles, scanning, or stored data.
