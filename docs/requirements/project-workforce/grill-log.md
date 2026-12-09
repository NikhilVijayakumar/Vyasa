# Grill Log: Local Project Workforce

Run with the `grill-me` skill. Answer each question with a recommendation; nothing is approved until confirmed.

**Status key:** *Settled* — existing documents decide. *Recommended* — low-risk answer, accept unless you object.
*Decision needed* — a real trade-off to choose.

| Dimension | Questions | Decision needed |
|---|---|---|
| Intent | Q1 | — |
| Scope | Q2, Q3 | — |
| Behaviour | Q4, Q5 | — |
| Data | Q6, Q7 | — |
| Integration | Q8, Q9 | — |
| Architecture | Q10 | — |
| Acceptance | Q11 | — |
| Ambiguity | Q12 | — |

## Intent

**Q1. What problem, for whom, and why now?**

- **Recommendation:** Give a person one local place to define how a kind of project is delivered — its teams, workflows, roles, skills and AI employees — and to plan and brief their work, so the same setup is not recreated for every project.
- **Why:** Vyasa already tracks projects and has a crew/task/skill model for workspace rules. The owner wants the same model to carry delivery work, and wants it kept local, with no Chakra login or shared company service.
- **Status:** Settled
- **Feeds:** FR-029 to FR-035; the package Intent

## Scope

**Q2. Are workforce definitions per workspace or global to the installation?**

- **Recommendation:** Per workspace, keyed like rules and skills (`<data>/workforce/<workspace-key>/`), with an optional copy from another workspace.
- **Why:** A workspace already owns its rules and skills; keeping the workforce at the same boundary avoids one global catalogue that mixes unrelated projects, and makes backup and removal predictable.
- **Status:** Settled
- **Feeds:** FR-029, FR-030; scenario "A scope is defined in one workspace"

**Q3. Which Chakra surfaces are imitated, and which are not?**

- **Recommendation:** Imitate Samanvaya for definitions, Yojana for planning, and Kaala for work records. Take only the roster and lifecycle ideas from the management apps; no payroll, attendance, leave, or company master data.
- **Why:** The owner named these surfaces and asked for a local version. The employment surfaces depend on a company service and are outside Vyasa's purpose.
- **Status:** Settled
- **Feeds:** FR-033, FR-034, FR-035; the package Scope

## Behaviour

**Q4. Does starting a workflow need approval, and what does approval cover?**

- **Recommendation:** Reuse the rule approval model: a workflow starts only after approval of its exact version, and any edit withdraws it. The plan preview is a second confirmation for the specific project.
- **Why:** The rules engine already binds approval to a content hash, and starting a project creates tasks; two confirmations match the existing consent model.
- **Status:** Settled
- **Feeds:** FR-032, FR-034; scenario "An edited workflow cannot start"

**Q5. What happens when a workflow step has no employee for its role?**

- **Recommendation:** Block the plan, list the missing roles and their steps, and offer to create the employee from the role template. Never auto-create an employee or reassign the step silently.
- **Why:** An unassigned task would sit in the plan without an owner. A visible gap is better than a guessed assignment, and creating an employee is a separate decision.
- **Status:** Settled
- **Feeds:** FR-033, FR-034; scenario "A missing employee blocks the plan"

## Data

**Q6. Where do definitions and state live?**

- **Recommendation:** Definitions as OKF markdown in the data folder; mutable state (projects, tasks, runs, approvals, evidence, time, tokens) in the local SQLite index.
- **Why:** This matches rules and skills, keeps definitions portable and reviewable, and keeps queryable state in the index. The owner chose this direction.
- **Status:** Settled
- **Feeds:** FR-029, FR-031, FR-033, FR-035; the package Constraints

**Q7. How are stable identifiers assigned without a server?**

- **Recommendation:** Derive a readable slug from the scope and role, then add a local sequence stored in the index; never reuse an identifier after retirement.
- **Why:** Readable ids help files and briefs; a local sequence prevents collisions without a central service. Reusing a retired id would attach old evidence to a new employee.
- **Status:** Settled
- **Feeds:** FR-029, FR-033; scenario "Retiring an employee preserves history"

## Integration

**Q8. Does the first release read OpenSpec context or also create and edit changes?**

- **Recommendation:** Read an existing change, its specs and tasks as context for the brief. Do not create or edit change files in the first release.
- **Why:** Reading is enough to brief a specification task and keeps the first release read-only toward repositories. Writing change files needs its own approval and ownership rules.
- **Status:** Settled
- **Feeds:** FR-035; scenario "A brief includes the OpenSpec context"

**Q9. Which starter content ships?**

- **Recommendation:** Ship editable starter packs for Electron/Python development, Azure deployment (definition and checklist only), Godot, documentation, OpenSpec SDD, and OKF capture. A pack is text, not an executable.
- **Why:** A new scope should not start blank, and the owner named these areas. Definition-only deployment avoids credentials and rollback in the first release.
- **Status:** Settled
- **Feeds:** FR-031, FR-032; scenario "A starter workflow is copied and edited"

## Architecture

**Q10. Reuse the workspace-rules crew engine or build a separate model?**

- **Recommendation:** Generalise the rules engine: a rule is a workflow of kind `evaluate`, its personas become employees when a scope instantiates them, and skills, approval, plans, runs and results stay shared.
- **Why:** Two agent models would drift in roles, skills, approvals and results. The owner chose one shared engine.
- **Status:** Settled
- **Feeds:** FR-031, FR-032, FR-035; the package Delivery

## Acceptance

**Q11. How is the offline and no-Chakra boundary proved?**

- **Recommendation:** An automated end-to-end test with the network blocked and no Chakra package installed, an import scan that finds no Chakra module, and a clean install test that exercises the full define-plan-brief path.
- **Why:** A claim of no dependency must be demonstrated, not asserted. The test also protects the boundary from a future convenience import.
- **Status:** Recommended
- **Feeds:** FR-029 to FR-035; the package Acceptance Expectations

## Ambiguity

**Q12. Is this a general-purpose project manager, and when does the UI ship?**

- **Recommendation:** No. The workforce plans and records AI-employee work inside a scope; it does not replace general project management. Ship the backend slices first, then one `ui-workforce` change with the workspace, editors, plan preview, task board and brief view.
- **Why:** The vision's non-goal still holds, and a separate UI change keeps the backend contract stable before screens depend on it.
- **Status:** Settled
- **Feeds:** FR-029 to FR-035; the package Delivery

## Confirmed decisions

Confirmed by the owner on 2026-12-09; each accepted the recommendation above.

- **Q2** — per-workspace definitions keyed like rules and skills, with an optional copy from another workspace.
- **Q5** — block the plan, list the missing roles and steps, and offer to create the employee from the role template.
- **Q7** — readable slug plus a local sequence; never reuse a retired identifier.
- **Q8** — read an existing OpenSpec change and its specs for a brief; do not create or edit change files in the first release.
- **Q9** — ship the six editable starter packs; Azure deployment is definition-only (definition and checklist, no execution).
- **Q12** — backend slices first, then one `ui-workforce` change; the workforce is not a general-purpose project manager.
