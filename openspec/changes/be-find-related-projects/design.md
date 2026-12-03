# Design: be-find-related-projects

## Scope and boundaries

The runtime adapter registers one read-only action that forwards to one application query. The query reads the SQLite index
only: the selected profile row, project aliases, and project identifiers and names. No profile file is read at query
time, nothing is scanned, and no path is returned. The existing profile selection rule (active checkout first, a
readable profile before an unreadable one, then the earliest seen) is reused rather than reimplemented.

## Flow and failure handling

Validate the identifier, `relationship_types`, `limit`, and `cursor` before touching the database; load the project
or fail with `PROJECT_NOT_FOUND`. Read the profile row the profile view selects and extract the declarations:

- schema 1 `related_projects`: a list of `{identity, relation}`; the relation is returned as declared
  (`depends_on`, `used_by`) or as `related_project` when declared `related`.
- schema 2 `project.relationships.related_project_ids`: a list of labels, each returned as `related_project`.

Resolve each declaration in this order: an exact remote alias (`project_aliases.alias_value`), then an exact
case-insensitive display name. Exactly one match resolves the declaration; none is `not_indexed`; several is
`ambiguous`. Both of the latter are reported in `unresolved` with the declared identity, never as a project. A
declaration that resolves to the queried project is dropped.

Deduplicate by (target project, relationship type), so two types to the same target both survive and one type is
reported once. A malformed or unreadable profile yields an empty relationship list plus whatever field values were
kept; it is not an error, because the profile view already exposes that state and the caller can inspect it with
`project.get`.

## Ordering, paging, and limits

Sort by case-insensitive display name, then project identifier, then relationship type. Page over that tuple with an
opaque cursor carrying all three components, so a second relationship type for the last target on a page is not
skipped. Default `limit` is 10 and the maximum is 100; `has_more` decides whether `next_cursor` is returned. The
unresolved list is bounded by the profile's own item limit and is returned whole, ordered by identity then type.

## Storage and freshness

No migration, no stored data change, and no index write. `observed_at` is the profile's recorded `read_at`; the
envelope's `freshness` and `index_version` describe the index. Implementation reuses the client's read-only
connection, which fails with `UNAVAILABLE` when there is no index.

## Verification and sequencing

Test-first at two layers:

- Query: resolution by alias and by name, schema 1 and schema 2 declarations, dedupe, self-reference removal,
  unresolved and ambiguous reporting, type filtering, ordering and cursors, empty profile, unknown project, and
  invalid input.
- Action contract: the action is listed by `system.help`, request/response shape, structured errors, index bytes
  unchanged, no path in the result.

Fixtures use disposable SQLite files and temporary workspace roots with real profile files, as the existing profile
tests do. Then run the full suite and the repository validators, update `docs/usage.md`, and record the outcome.

## Architecture decision checkpoint

No new architecture decision: the action applies the existing relationship entity
(`knowledge/architecture/data-model/relationships-and-runs.md` §11) and the existing interface contract
(`knowledge/architecture/cli-interface/context-and-related.md` §10) to data the index already stores. The deferred
candidate sources are recorded in the proposal, not decided here.

## Risks and review

Name collisions are the main correctness risk; reporting them unresolved is the mitigation. Schema 2 labels are not
identities, so a label can only match a display name or alias and may remain unresolved; this is documented in the
action description. This design is a draft, not evidence of implementation or test completion.
