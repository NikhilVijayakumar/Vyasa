# Change Proposal: be-workforce-employees

- **Change ID:** `be-workforce-employees` — branch `feature/be-workforce-employees-employees` (roadmap phase P4)
- **Requirement package:** `docs/requirements/project-workforce/requirement.md`, FR-033
- **Depends on:** `be-workforce-definitions`
- **Related changes:** `be-workforce-planning`, `be-workforce-briefs`, `be-workforce-portfolio`, `ui-workforce`

## Why

A workflow names the roles that do each step, but a role is only a template. A person needs local AI employees that instantiate a role in a team, carry a goal and backstory, know which skills and knowledge to use, and report to another employee, without a login or company account. This change adds those records and their lifecycle on top of the definitions layer.

## What Changes

- **workforce-employees** (new capability): an AI employee record stored as OKF markdown inside its scope, created from a role in a team.
- **Employee fields** (FR-033): name, goal, backstory, skills, knowledge paths, reporting line, and status.
- **Reporting line** (FR-033): `reports_to` must name an active employee in the same scope; a self-report or cycle is refused.
- **Knowledge references** (FR-033): relative paths to the OKF bundle or project documentation, kept as references and reported when missing.
- **Retirement** (FR-033): retire an employee without deleting the record, its identifier, or anything recorded against it; a retired employee cannot be a manager.
- **No sign-in** (FR-033): no password, e-mail, remote identity, token, or sign-in field exists or is accepted.

Excluded: planning projects, creating tasks or runs, brief assembly, work records, the UI, and any authentication or synchronization.

## Knowledge References

- `knowledge/concepts/local-workforce.md` — the AI employee and its local-only boundary
- `knowledge/decisions/local-workforce-phase.md` — phase and engine choice
- `knowledge/decisions/workforce-definitions-per-workspace.md` — employees belong to one workspace
- `knowledge/decisions/workforce-identifiers-stable.md` — stable identifiers and no reuse
- `knowledge/concepts/workspace-rules.md` — the existing persona and skill model this generalises
- `knowledge/concepts/field-ownership.md` — the workforce owns its records and never project facts
- `knowledge/concepts/local-first.md` — no login, network service, or cloud database

## Risks

- A reporting cycle could make assignment ambiguous: cycles and self-reports are refused before a file is written.
- A retired employee could still be assigned: a retired record is inactive and cannot be a manager or an assignee.
- Knowledge paths could escape the workspace: only relative paths that resolve inside the workspace or data folder are accepted, and they are read as text, never executed.
- Retirement could lose history: retirement changes status only; no file, id, or referencing record is deleted.
- A hand-edited file could introduce an unknown credential field: unknown fields, including password, e-mail and sign-in fields, are rejected.

## Open Questions

None blocking.
