# Phase Acceptance Criteria — Vyasa (व्यास)

**Status:** Draft

**Knowledge references**
- `knowledge/product/scope-and-roadmap.md` — what each phase includes, excludes, and delivers

A phase is complete only when every criterion below is verified by an executed check. Use the `phase-gate-verification` skill.

---

## Phase 1 — Local Workspace Intelligence

Phase 1 is complete when:

1. A user can configure multiple workspace roots and exclusions.
2. Supported projects are discovered reproducibly.
3. Metadata is extracted only through documented rules and recognized evidence.
4. Unknown fields are not fabricated.
5. Queries return matching project records with useful evidence references.
6. A project can be queried even when the user is working in a different repository.
7. Scan failures are reported without unnecessarily losing previously valid index data.
8. Repeated scans do not create duplicate projects merely because their paths or metadata ordering changed.
9. Index refresh does not overwrite human-maintained project information.
10. The backend works without external services.
11. Tests verify normal operation, error cases, identity behaviour, and supported detection rules.
12. Setup and operational instructions are sufficient for another developer to run the service.

---

## Phase 2 — Shared Project Registry

Phase 2 is complete when:

1. Project metadata can be synchronized with the agreed workbook.
2. A second device can retrieve shared records without cloning every repository.
3. Human-managed registry values are preserved according to the field ownership rules.
4. Local paths, credentials, and machine-specific configuration are never exported.
5. Failed synchronization does not invalidate the local index.
6. Conflicts and partial failures are observable and recoverable.
7. Records can be matched consistently across devices.
8. Tests demonstrate correct behaviour for new, existing, changed, and conflicting records.

---

## Phase 3 — Remote Repository Discovery

Phase 3 is complete when:

1. Configured repositories can be discovered through the supported APIs.
2. Remote metadata can be retrieved without cloning or checking out repositories.
3. Supported files can be inspected through provider APIs where access permits.
4. Pagination and common API failures are handled predictably.
5. Remote projects can be matched to existing project records using documented rules.
6. Ambiguous matches and duplicate candidates are flagged for review.
7. Credentials are never written to shared registry records.
8. Inaccessible repositories are distinguished from confirmed absence.
9. Tests cover public access, authenticated access, pagination, permissions, and rate limits.

---

## Phase 4 — Local Project Workforce

Phase 4 is complete when:

1. A scope, its teams, stages, role templates, task templates, skills, workflows and AI employees can be defined offline with no Chakra login, package, database or shared company service.
2. Definitions are OKF markdown under the data folder and are portable: a written and re-read definition matches the validated model.
3. Cross-scope references, duplicate stage positions, later-step or missing dependencies, repeated step keys, and empty workflows are refused with a named reason.
4. A workflow starts only after approval of its exact version, and editing it withdraws the approval.
5. A plan is previewed before anything is created; a missing employee blocks the plan and names the missing role and step.
6. Confirming a plan creates one task per step, assigns the employee for each role, wires dependencies, and repeating the start creates no duplicate tasks.
7. A task brief is assembled from the employee, template, skills, OKF knowledge paths, OpenSpec context and earlier outputs, is bounded, and reports what was cut.
8. Project, task, run, outcome, evidence, time and token records are stored locally, and agent output is marked untrusted.
9. Retiring an employee preserves the projects, tasks, runs and evidence already recorded for them, and a retired identifier is never reused.
10. The first release writes nothing into any repository and does not execute deployments.
11. The existing workspace-rules data, approvals, runs and results still work after the engine is generalised.
12. An automated test proves the offline and no-Chakra boundary, backed by an import scan.
13. Tests cover the definition, validation, planning, briefing and work-record behaviour, including the negative cases above.
