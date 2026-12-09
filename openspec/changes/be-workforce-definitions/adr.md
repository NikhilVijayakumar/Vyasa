# Architecture Decision Record: be-workforce-definitions

## 1. Decision Status

- **Status:** Proposed
- **Date:** 2026-12-09
- **OpenSpec Change ID:** `be-workforce-definitions`
- **Decision owners:** Vyasa owner
- **Related artifacts:** `proposal.md`, `design.md`, `specs/workforce-definitions/spec.md`

## 2. Decision Checkpoint

- [ ] New decision required
- [x] Existing decision applies
- [ ] No new ADR required

### Rationale

This change introduces no new architectural choice of its own. It applies durable decisions already recorded in the knowledge bundle:

- `knowledge/decisions/local-workforce-phase.md` — the workforce is phase 4, native, and generalises the rules engine.
- `knowledge/decisions/workforce-definitions-per-workspace.md` — definitions belong to one workspace and copying is explicit.
- `knowledge/decisions/workforce-identifiers-stable.md` — a readable slug plus a local sequence, and no identifier is ever reused.
- `knowledge/decisions/rule-approval-is-bound-to-one-version.md` — approval is the hash of the exact approved version; an edit withdraws it.

The remaining choices follow the existing workspace-rules conventions: OKF files in the data folder, JSON-valued front matter, atomic writes, skills as shared text, and SQLite for machine-local state.

## 3. Consequences

- The definition layer adds two additive tables and a fenced data folder; it changes no existing table or rule.
- Approval covers referenced task templates, role templates and skills as well as the workflow file, so editing any of them withdraws approval. This is stricter than approving only the workflow text, and is required so the approver sees the work the agent would actually receive.
- Identifiers are never reclaimed, so the identifier table grows by one row per record and retains retired rows.

## 4. Implementation Guidance

- Do not add a second skill library; reuse `application/skills.py`.
- Do not write outside `<data>/workforce/`; do not touch a repository or project fact.
- Keep files the source of truth; the index holds identifiers and approvals only.
- Stage whole-scope writes and copies before replacing, so a failure leaves the previous tree intact.

## 5. Validation and Review

- **Validation approach:** unit, integration, persistence and contract tests for every specification scenario.
- **Required evidence:** pytest output, migration-chain test, `openspec validate --strict`, a manual CLI round-trip.
- **Review trigger:** a need to share definitions implicitly, to reuse identifiers, or to store definitions only in SQLite.
