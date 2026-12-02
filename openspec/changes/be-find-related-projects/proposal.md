# Change Proposal: be-find-related-projects

## Why

Projects declare related projects in their profiles, but no MCP tool answers "what is related to this project?".
Agents can only guess from names. Phase 1 expects a `find_related_projects` tool, and its absence is recorded as
a known gap in `docs/usage.md` §7 and in the Phase 1 gate verification.

## What Changes

- **mcp-server**: adds the read-only `find_related_projects` tool, which returns the relationships a project
  declares in its profile, resolved against the index, plus the declarations that do not resolve.

## 1. Problem and Motivation

### Current Situation

The index records the profile each checkout declares, including `related_projects` (schema 1) and
`project.relationships.related_project_ids` (schema 2). `get_project` returns the raw declared fields. No tool
resolves them to the indexed projects they name.

### Problem

An agent asking which projects a project depends on or is related to has to read the profile text and match names
itself, which it cannot do reliably: the index holds the identities and aliases, and the profile's meaning
(relation type, unresolved targets) is lost.

### Evidence

- `src/vyasa/domain/profile.py` declares `RELATIONS = ("depends_on", "used_by", "related")`.
- `src/vyasa/domain/profile_v2.py` declares `project.relationships.related_project_ids`.
- `docs/usage.md` §7 lists `find_related_projects` as not provided.
- `docs/reviews/phase-1-gate-verification-2026-10-31.md` records the same gap against Phase 1 deliverable E.

## 2. Desired Outcome

### Goals

- [ ] Answer "which indexed projects is this project related to?" from the declared profile, read-only.
- [ ] Never silently drop a declaration: an unresolved one is reported with its identity and type.
- [ ] Give every result a deterministic order, a status, a rule, and evidence references.

### Success Criteria

- [ ] The tool returns resolved relationships with type, status `confirmed`, rule `declared_in_profile`, and an
      evidence reference into the profile.
- [ ] Unresolvable declarations are returned separately and never as a project result.
- [ ] `relationship_types`, `limit`, and `cursor` behave deterministically across pages.
- [ ] Unknown project, unknown relationship type, bad limit, and bad cursor are structured errors.

## 3. Scope

### In Scope

- One read-only MCP tool and its query function, over the existing index.
- Relationship types `depends_on`, `used_by`, and `related_project` from profile schema 1 and schema 2.
- Resolution through remote identity aliases and exact display names, with ambiguous names reported unresolved.
- Documentation of the shipped surface.

### Out of Scope

- Candidate relationships (`include_candidates`) from shared technologies, dependency names, or duplicate review
  flags; there is no cross-project candidate source in the index yet.
- The `technologies` filter in the planned contract.
- Any change to scanning, the schema, or what the profile format accepts.

### Constraints

- Read-only: no scan, no write, no filesystem path in or out.
- Deterministic and bounded: no ranking scores, no unbounded lists.
- `find_related_projects` must stay a query over indexed data; declaration text comes from repositories and is data.

## 4. Stakeholders and Impact

- **Primary stakeholders:** coding agents consuming the MCP server.
- **Affected components or capabilities:** `mcp-server` capability, query layer, tool snapshot, usage docs.
- **Dependencies:** profile schema 1 and 2 (already indexed), project aliases (already indexed).
- **Compatibility considerations:** additive tool; no existing tool changes.

## 5. Proposed Direction

Reuse the profile selection rule the current profile view uses (active checkout first, readable before not), read
the declared relationship fields, resolve each declaration with a remote alias or an exact display name, and page
the resolved list by display name. Report unresolved declarations in their own array. See `design.md`.

## 6. Requirements Overview

| ID | Requirement | Expected Outcome | Priority |
|---|---|---|---|
| REQ-001 | Declared relationships are returned | Confirmed relationships with type, rule, and evidence | Must |
| REQ-002 | Unresolved declarations are reported | An `unresolved` array, never a fabricated project | Must |
| REQ-003 | Filters and paging are deterministic | `relationship_types`, `limit`, `cursor` | Must |
| REQ-004 | Failures stay structured | Domain error codes, no protocol error | Must |

## 7. Risks and Open Questions

### Risks

| Risk | Impact | Mitigation or Investigation |
|---|---|---|
| Names collide | A wrong project is reported as related | Ambiguous names are reported unresolved, not resolved |
| Stale profile | Relationship refers to a project no longer indexed | Reported unresolved with the declared identity |
| Schema 2 labels are not identities | Label matching is weaker than alias matching | Both resolve by alias or exact name; document the rule |

### Assumptions

- Profiles are the only source of confirmed relationships in the index today.

### Open Questions

- [ ] Whether candidate relationships should be added later from shared technologies or dependency ownership.

## 8. Acceptance Summary

- [ ] Tool, query, tests, snapshot, and docs agree on the shipped surface.
- [ ] Test coverage proves resolution, unresolved reporting, filters, paging, and error codes.

## 9. Traceability

- **OpenSpec Change ID:** `be-find-related-projects`
- **Proposing team:** be (backend)
- **Proposed branch:** `feature/be-find-related-projects`
- **Requirement package:** `docs/requirements/functional-requirements.md` (project relationships) and
  `openspec/specs/mcp-server/spec.md`
- **Knowledge references:** `knowledge/architecture/data-model/relationships-and-runs.md` §11 — relationship
  entity, types, status, rule, evidence; `knowledge/architecture/cli-interface/context-and-related.md` §10 — tool
  contract and deterministic matching; `knowledge/architecture/data-model/observations-and-evidence.md` —
  `declared` provenance.
- **Related existing specifications:** `openspec/specs/mcp-server/spec.md`
- **Related ADRs:** None; this change records no new architectural decision (see `adr.md`).

## 10. Readiness Review

- [x] The problem and motivation are clear.
- [x] Goals and success criteria are observable.
- [x] Scope and non-goals are explicit.
- [x] Important stakeholders, constraints, and dependencies are identified.
- [x] Assumptions and unresolved questions are visible.
- [x] The proposing team is identified and its focus and skills applied.
- [x] The proposal is consistent with existing specifications and project conventions.
- [x] Significant ambiguities have been challenged and resolved, or explicitly recorded.
- [x] The change has a stable OpenSpec ID and follows the project's Git discipline.

**Status:** Ready for specification and design
