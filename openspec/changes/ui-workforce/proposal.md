# Change Proposal: ui-workforce

- **Change ID:** `ui-workforce` — branch `feature/ui-workforce` (roadmap phase P4)
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`, `be-workforce-briefs`, `be-workforce-portfolio`, `be-workforce-chakra-parity`, `be-workforce-chakra-bundle`, `be-workforce-chakra-sync`

## Why

Vyasa's Python backend now provides the full local workforce engine (scopes/divisions, teams, stages, role/task templates, workflows, AI employees, planning, sprints, bounded OpenSpec briefs, runs, portfolio, Chakra bundle export/import, and opt-in Chakra sync). Unlike Chakra's Karma suite, Vyasa requires **no login** and focuses on **AI employees and divisions for development, documentation, OpenSpec specification, and OKF knowledge**. Users need a Riddhi-style Workforce workspace inside Vyasa's Electron + React UI (`UI/`) to manage these local workflows and AI employees.

## What Changes

- **IPC bridge (`UI/src/main/commands.ts`):** Register `vyasa:workforce-*` commands forwarding to `workforce.*` backend actions (`scope`, `team`, `role`, `task`, `workflow`, `employee`, `project`, `sprint`, `run`, `report`, `portfolio`, `bundle`, `chakra`).
- **Workforce (Riddhi) UI (`UI/src/renderer/workforce/`):**
  - **No login gate:** Directly scoped to the active configured workspace root.
  - **Portfolio & Scopes/Divisions:** View scope portfolio readiness (`project_links`, `uncovered_roles`, `unapproved_ids`, `missing_evidence_count`), create scopes, and inspect divisions/teams, roles, task templates, and workflows (with one-click workflow approval).
  - **AI Employees (Riddhi Roster):** List active/retired AI employees, create employees, and retire them without deleting history.
  - **Projects, Sprints & Runs (Yojana + Kaala):** Preview and start projects from approved workflows (including `"human"` or AI assignments), manage sprints, assemble bounded OpenSpec briefs, start/submit/cancel runs, and view timesheet/token reports.
  - **Chakra Exchange:** Export/import `chakra-bundle/1` JSON and check/trigger opt-in Chakra sync.
- **Navigation (`UI/src/renderer/desktop.tsx` & `src.tsx`):** Add `Workforce` nav item and localization keys.

## Knowledge References

- `knowledge/concepts/local-workforce.md`
- `knowledge/architecture/frontend-architecture.md`
- `knowledge/concepts/vyasa-ui-product.md`
