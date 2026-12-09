# Design: ui-workforce

## Architecture
- `UI/src/main/commands.ts`: declarative entries for `vyasa:workforce-*` channels (matching `vyasa:rule-*` and `vyasa:skill-*` patterns).
- `UI/src/renderer/workforce/WorkforcePanel.tsx`: self-contained Workforce (Riddhi) panel using `@nikhilvijayakumar/astra` (`IpcService`, `useDataState`, `StateType`), `@nikhilvijayakumar/prati` (`useLanguage`, `DataTable`), and MUI layout primitives, organized into sub-tabs:
  1. **Overview & Portfolio** (scopes, readiness gaps, uncovered roles, missing evidence, approve workflows, create scope)
  2. **AI Employees** (Riddhi roster, active/retired filter, hire form, retire action)
  3. **Projects, Sprints & Runs** (plan & start project with AI/human assignment, sprint create/start/close, brief preview with OpenSpec change, start/submit/cancel run, timesheet/token summary)
  4. **Chakra Bundle & Sync** (export/import `chakra-bundle/1`, `chakra status|push|pull`)
- `UI/src/renderer/desktop.tsx` & `UI/src/renderer/src.tsx`: add `'workforce'` page and `nav.workforce.*` localization strings.
