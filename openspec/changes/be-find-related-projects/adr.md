# Architecture Decision: be-find-related-projects

Status: Proposed. No new durable architecture decision is warranted.

The action introduces no new entity, storage, boundary, or trust rule. It reads the profile fields the index already
stores and applies:

- `knowledge/architecture/data-model/relationships-and-runs.md` §11: a confirmed relationship has a type, status,
  rule, and evidence references.
- `knowledge/architecture/cli-interface/context-and-related.md` §10: the read-only action contract, deterministic
  matching, and the prohibition on invented confidence scores.

The two decisions specific to this change are recorded as action behaviour, not architecture: schema 1 `related`
declarations and schema 2 `related_project_ids` labels both surface as `related_project`, and a declaration that
does not resolve to exactly one indexed project is reported unresolved rather than guessed. Both are covered by
the specification and the API contract, so a separate knowledge decision would duplicate them.

If candidate relationships are added later (shared technologies, dependency ownership, duplicate flags), that
change will need its own decision about rules and confidence, because it would produce `candidate` results rather
than declared ones.
