# Tasks: be-stack-and-practice-detection

Knowledge: `knowledge/concepts/repository-analysis-facts.md`. Each slice is test-first (pytest).

## Prerequisite

- [ ] 0.1 Migration `0016_stack_and_practices.sql` (`detected_by`; rebuild `checkout_markers` with `e2e_tests`, `ui_mockups`); migration-chain and row-preservation tests.

## Vertical slices

- [ ] 1.1 Catalogue v2: `files` and category `stack` flag in the model and loader, validation errors named by field; `technology.list` returns `stack` and `detected_by`; tests for valid and malformed entries and the list output.
- [ ] 1.2 File-based detection (Godot, Unreal, Unity, Flutter and the patterns) stored with `detected_by`; tests: root only, nested not detected, content not read, both dependency and file sources.
- [ ] 1.3 New dependency entries (Electron, Tauri, PySide, Qt for Python, React Native, Streamlit, Gradio, Playwright, Cypress, Selenium, Bevy, pygame) with manifest fixtures per ecosystem.
- [ ] 1.4 GDScript language (`file_types.json` v3) and `primary_language` in the facts; tests for most files, tie, none, no checkout.
- [ ] 1.5 Markers `e2e_tests` and `ui_mockups` (rules v3, `MARKER_SINCE`); tests for each rule, any depth, case, unit tests not e2e, older observation unknown, `marker` filter accepts them.
- [ ] 1.6 Facts rows carry the two markers and `primary_language`; update the capability notes in `docs/cli-queries.md`; row-shape and parity tests.

## Verification and closeout

- [ ] 2.1 Backend suite passes; real-data smoke on a copy of the live data folder (technologies detected before and after a scan, markers found); rebuild the installed CLI.
- [ ] 2.2 `openspec validate be-stack-and-practice-detection --strict`; security pass by inspection (names only, no new reads); archive after merge to `develop`.
