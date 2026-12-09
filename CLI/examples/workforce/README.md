# Example Workforce Bundle: Internal Engineering Stack

This bundle defines a **common, step-by-step engineering process** shared by both human and AI workers, eliminating vibe coding and hallucinations across five platform-specific delivery workflows.

## Shared Guidelines (Skills in `skills.json`)

- `openspec-okf-process`: Clarify & grill → OKF knowledge-first → OpenSpec specs/contract/design/tasks → human approval → vertical slices → knowledge capture.
- `python-guidelines`: Pure domain separation, typing, Red-Green-Refactor pytest coverage.
- `ui-ux-guidelines`: Loading/empty/error/success states, design tokens, keyboard/a11y, localization, light/dark parity.
- `security-guidelines`: Untrusted data, closed allow-lists, path/symlink containment, no secrets/paths in errors.
- Stack-specific skills:
  - `adhara-sutra-cli` (`nikhi-adhara-sutra`)
  - `fastapi-backend` (FastAPI)
  - `amsha-crewai` (`Amsha`)
  - `prati-astra-react` (`@nikhilvijayakumar/prati`, `@nikhilvijayakumar/astra`)
  - `electron-adhara-bridge` (`@nikhilvijayakumar/adhara-bridge`)
  - `ui-design-qa` (layout placement, WCAG color contrast, color theory, typography, navigation)
  - `qa-automation` (automated BE/FE/integration break-testing & sprint regression)

## Workflows (in `bundle.json`)

### Single-Platform Delivery (`spec` → `arch` → `impl` → `e2e` → `qa` → `audit` → `fix`)
1. **`python-cli-delivery`** — Python CLI on `nikhi-adhara-sutra`
2. **`python-fastapi-delivery`** — Python FastAPI service
3. **`python-crewai-delivery`** — Python CrewAI on `Amsha`
4. **`react-ui-delivery`** — React UI on `Prati` + `Astra`
5. **`electron-ui-delivery`** — Electron UI on `Prati` + `Astra` + `adhara-bridge`

### Full-Stack Delivery (`spec` → `be-arch`/`fe-arch` → `be-impl`/`fe-impl` → `integration` → `qa-be`/`qa-fe`/`qa-design` → `audit` → `fix`)
6. **`electron-python-fullstack`** — Electron UI (`Prati` + `Astra` + `adhara-bridge`) + Python CLI (`nikhi-adhara-sutra`)
7. **`react-fastapi-fullstack`** — React UI (`Prati` + `Astra`) + Python FastAPI

### Sprint / Collection-of-Features Regression
8. **`sprint-regression-release`** — Full-sprint BE + FE + FE/BE integration regression (`reg-integration`), UI design + security regression audit (`reg-ui-sec`), and fixes + sign-off (`reg-fix`).
