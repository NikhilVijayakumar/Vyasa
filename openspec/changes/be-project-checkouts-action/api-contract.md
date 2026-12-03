# Interface and Data Contract: be-project-checkouts-action

Status: Draft. No schema migration; the data already exists in the index.

## Action

`project.checkouts` — read-only; payload `{ "project_id": string }` (required, non-empty, at most 200 characters).

## Result

```json
{
  "schema_version": "1",
  "data": {
    "project_id": "e620f8eda2274e9397a3f7430f22c012",
    "checkouts": [
      { "checkout_id": 1, "state": "active", "path": "E:/Work/example" }
    ]
  },
  "meta": { "generated_at": "2026-12-03T00:00:00+00:00", "index_version": 13, "freshness": "current" }
}
```

`state` is the checkout state the index records (`active`, `missing`, `inaccessible`). `path` is the stored local path,
local data for the desktop application only.

## Errors

`INVALID_INPUT` for a missing or malformed identifier, `PROJECT_NOT_FOUND` for an unknown one, `INDEX_UNAVAILABLE` when
there is no index.

## Invariants and trust boundary

- Reads the index only; never scans, writes or reads repository files.
- The only action that returns a checkout path; a test pins every other action path-free.
- The desktop main process uses the path only to set a terminal's working folder after checking it is an existing directory;
  it never forwards it to the renderer's agent-facing text.

## Compatibility

Additive: a new action. Existing actions and their results do not change.
