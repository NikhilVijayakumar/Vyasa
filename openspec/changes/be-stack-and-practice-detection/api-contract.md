# Interface and Data Contract: be-stack-and-practice-detection

- **OpenSpec Change ID:** `be-stack-and-practice-detection`
- **Proposing team:** be
- **Related:** `proposal.md`, `specs/`, `design.md`, change `be-repo-analysis-facts`

## 1. Purpose

Widen what a scan recognises (project-file technologies, two markers, GDScript) and expose it through the existing operations. No new action. Capability `repo_analysis` stays 1 (additive fields).

## 2. Interface Surface

| Operation | Change |
|---|---|
| `analysis.repos` / `query analysis` | Rows gain `primary_language` (string\|null) and the markers `e2e_tests`, `ui_mockups` (`true\|false\|null`). |
| `technology.list` / `query technologies` | Each entry gains `stack` (bool) and `detected_by` list (`dependency`, `file`); the catalogue grows. |
| `project.get` and checkout technology evidence | A technology found by file reports `detected_by: file` and the matched path in its sources. |

## 3. Error Model

No new errors. Unknown input errors are unchanged.

## 4. Trust Boundary

File-based detection uses names from the walk only: no file is opened, so a hostile repository cannot influence anything beyond which fixed catalogue entries match its file names. Matched paths are repository-relative and bounded (the existing path cap). Facts stay machine-local in Vyasa's data folder.

## 5. Data Model

Migration `0016_stack_and_practices.sql`:
- `checkout_technologies.detected_by TEXT NOT NULL DEFAULT 'dependency' CHECK (detected_by IN ('dependency','file'))`. The `manifests` column holds the sources: manifest paths for dependency detection, the matched project file path for file detection.
- `checkout_markers` rebuilt (as in `0015`) with `marker` allowed values extended by `'e2e_tests'` and `'ui_mockups'`; rows copied one for one.

Catalogue (`technologies.json`, version 2): entries gain optional `files` (list of exact root names, `*.ext` root patterns, or one `dir/name` relative path) beside `dependencies`; categories are declared with a `stack` flag (web-framework, ui-framework, desktop-framework, mobile-framework, game-engine, machine-learning-app are stack; testing, database, data-validation, serialization, http-client, build-tool, styling, async-runtime, rpc, cli, task-queue, language-tooling, agent-protocol, data-science are not).

Marker rules (`markers.json`, version 3): `e2e_tests` (directories `e2e`, `end-to-end`, `e2e-tests`, `cypress`, `playwright` at any depth; files `*.e2e.*`, `*.e2e-spec.*`, `*_e2e.py`, `test_e2e*.py`, `playwright.config.*`, `cypress.config.*`, `wdio.conf.*`) and `ui_mockups` (directories `mockups`, `mockup`, `wireframes`, `wireframe`, `prototypes` at any depth; files `*.fig`, `*.sketch`, `*.xd`).

## 6. Compatibility and migration

Additive. Old observations: no `e2e_tests` / `ui_mockups` row and markers version below 3, so both read unknown (via `MARKER_SINCE`); technologies for old observations stay as scanned until the next scan. `primary_language` is derived from the existing `checkout_languages` counts and is available immediately. Rollout: backend first, then `ui-dashboard-refinements`.

## 7. Traceability

File and dependency technologies, flag, GDScript, primary language → `stack-detection`; two markers → `project-markers` (modified).

## 8. Open Questions

None blocking.
