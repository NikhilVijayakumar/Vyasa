# Architecture Decision Record: be-workforce-briefs

## 1. Decision Status

- **Status:** Proposed
- **Date:** 2026-12-09
- **OpenSpec Change ID:** `be-workforce-briefs`
- **Decision owners:** Vyasa owner
- **Related artifacts:** `proposal.md`, `design.md`, `specs/workforce-briefs/spec.md`

## 2. Decision Checkpoint

- [ ] New decision required
- [x] Existing decision applies
- [ ] No new ADR required

### Rationale

Four durable decisions in the knowledge bundle govern this change:

- `knowledge/decisions/workforce-briefs-are-bounded.md` — the brief is assembled in a fixed order under total and per-source caps, and every shortened or dropped source is reported.
- `knowledge/decisions/workforce-reads-openspec-context-only.md` — a brief may read an existing OpenSpec change, its specifications and its tasks, but the first release never creates or edits OpenSpec files.
- `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md` — agent output is bounded, agent-labelled data handed back through the command line.
- `knowledge/decisions/explicit-operations-are-separate-actions.md` — briefing, starting, submitting and cancelling are separate explicit actions.

The run and work-record shape follows the existing workspace-rules run model and the planning task model. The remaining choices are implementation detail, not new architecture.

## 3. Consequences

- A brief may be shortened; the cut list makes the omission honest, and a repeatedly cut source signals that a knowledge file or skill should be split.
- A run records the brief hash and cuts, not the full brief; the brief can be rebuilt and compared.
- A task cannot run before its dependencies are `done`; this keeps earlier outputs meaningful.
- A task has one running run; cancellation is the explicit recovery path.
- Unknown elapsed time and tokens remain null, so they cannot be mistaken for zero.
- No operation writes a repository, so code and documentation work remains a later, separately approved change.

## 4. Implementation Guidance

- Keep source ordering and caps in a pure domain module; test cuts at a UTF-8 boundary.
- Re-resolve every knowledge path at read time and reject symlink escapes, even if it was valid at save time.
- Read only `openspec/changes/<id>` under the workspace root; never write, archive, or delete.
- Store only the brief hash and cuts on the run.
- Set `output_source = 'agent'` and `output_trusted = 0`; label earlier output as untrusted in the brief.
- Update the run and task in one transaction for start, submit and cancel.
- Add the partial unique index for one running run per task.
- Never launch an agent, run a skill script, or write outside the local index.

## 5. Validation and Review

- **Validation approach:** unit, integration, persistence, contract and security tests for every scenario, plus a checkout snapshot test.
- **Required evidence:** pytest output, cut/missing assertions, null-versus-zero assertions, checkout snapshot equality, `openspec validate --strict`.
- **Review trigger:** a need to write a repository, launch an agent, store the full brief, relax the caps silently, or let a task start with unfinished dependencies.
