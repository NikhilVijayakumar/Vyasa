# Change Proposal: be-workforce-definitions

- **Change ID:** `be-workforce-definitions` — branch `feature/be-workforce-definitions-definitions` (roadmap phase P4)
- **Requirement package:** `docs/requirements/project-workforce/requirement.md`, FR-029 to FR-032
- **Related changes:** `be-workforce-employees`, `be-workforce-planning`, `be-workforce-briefs`, `be-workforce-portfolio`, `ui-workforce`

## Why

Vyasa can say what projects exist, but it cannot say how a kind of project is delivered or who does each part. A person with Electron, Python, Azure, Godot, documentation, OpenSpec and OKF projects repeats the same setup in each project. This change adds local scopes, teams, stages, reusable role and task templates, and approved workflows, stored as OKF files in Vyasa's data folder with no Chakra login, package, database, or shared company service.

## What Changes

- **workforce-definitions** (new capability): a per-workspace folder of OKF markdown defining scopes, teams with ordered stages, role templates, task templates and workflows, validated and read back as one typed model.
- **Scope definition** (FR-029): an objective, technologies, teams and optional links to indexed projects; editing it never changes a repository or a project fact.
- **Team and stage definitions** (FR-030): teams belong to exactly one scope and stages are ordered, named, and produce a named output.
- **Template catalogue** (FR-031): reusable role templates, task templates and skill references; skills remain the existing shared text and are never executed.
- **Workflow definition** (FR-032): ordered task templates with dependencies and a kind; approval is bound to one version that includes every referenced template and skill.
- **Copy** (Q2): copy a scope and its definitions explicitly from another workspace; nothing is shared implicitly.
- **Identifiers** (Q7): a readable slug plus a local sequence stored in the index; a retired id is never reused.

Excluded: employees, planning, projects, tasks, runs, briefs, portfolio read models, the desktop UI, code or documentation writes, deployments, and any Chakra import or export. Those are later changes in the delivery plan.

## Knowledge References

- `knowledge/concepts/local-workforce.md` — the scope, team, stage, role template, task template, workflow, and local-only boundary
- `knowledge/decisions/local-workforce-phase.md` — why the layer is phase 4, native, and generalises the rules engine
- `knowledge/decisions/workforce-definitions-per-workspace.md` — definitions belong to one workspace; copy is explicit
- `knowledge/decisions/workforce-identifiers-stable.md` — readable slug plus local sequence; retired ids are never reused
- `knowledge/concepts/workspace-rules.md` — the existing skill, approval, and untrusted-result model this change reuses
- `knowledge/decisions/rule-approval-is-bound-to-one-version.md` — approval is the hash of the exact approved version
- `knowledge/concepts/field-ownership.md` — the workforce owns its definitions and never project facts
- `knowledge/concepts/local-first.md` — no required login, network service, or cloud database
- `knowledge/technologies/okf.md` — the definition file format

## Risks

- A scope could silently drift from the indexed projects it points at: links are read-only references and missing projects are reported, never rewritten.
- A workflow could be approved and then change underneath the approver: approval covers the workflow and every referenced template and skill, so any edit withdraws it.
- Two stores (OKF files and the SQLite sequence and approvals) could disagree: files remain the source of truth for definitions, and the index holds only identifiers and approvals.
- Copying a scope could overwrite existing definitions: copy is additive and all-or-nothing, and refuses an existing id in the destination.
- A malformed hand-edited file could break a whole scope read: each invalid definition is reported by id and does not hide the valid ones.

## Open Questions

None blocking; all six grill decisions were confirmed by the owner on 2026-12-09.
