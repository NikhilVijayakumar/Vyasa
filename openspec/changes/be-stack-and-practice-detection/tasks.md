# Tasks: be-stack-and-practice-detection

Knowledge: `knowledge/concepts/repository-analysis-facts.md`. Each slice is test-first (pytest).

## Prerequisite

- [x] 0.1 Migration `0016_stack_and_practices.sql` (`detected_by`; rebuild `checkout_markers` with `e2e_tests`, `ui_mockups`); migration-chain and row-preservation tests.

## Vertical slices

- [x] 1.1 Catalogue v2: `files` and category `stack` flag in the model and loader, validation errors named by field; `technology.list` returns `stack` and `detected_by`; tests for valid and malformed entries and the list output.
- [x] 1.2 File-based detection (Godot, Unreal, Unity, Flutter and the patterns) stored with `detected_by`; tests: root only, nested not detected, content not read, both dependency and file sources.
- [x] 1.3 New dependency entries (Electron, Tauri, PySide, PyQt, React Native, Streamlit, Gradio, Playwright, Cypress, Selenium, Bevy, pygame) with manifest fixtures per ecosystem.
- [x] 1.4 GDScript language (`file_types.json` v3) and `primary_language` in the facts; tests for most files, tie, none, no checkout.
- [x] 1.5 Markers `e2e_tests` and `ui_mockups` (rules v3, `MARKER_SINCE`); tests for each rule, any depth, case, unit tests not e2e, older observation unknown, `marker` filter accepts them.
- [x] 1.6 Facts rows carry the two markers and `primary_language`; update the capability notes in `docs/cli-queries.md`; row-shape and parity tests.

## Verification and closeout

- [x] 2.1 Backend suite passes (1311 passed; 1 pre-existing failure: `test_persistent_session_serves_hello_then_requests`). Real-data smoke on a copy of the live data folder: after a scan 10 repositories show Electron, 13 have e2e tests, 9 mockups; real Unreal projects (Tantra, film1) are detected by their `.uproject`. Flutter was left out of the catalogue: its `pubspec.yaml` is shared with plain Dart packages. Installed CLI rebuilt.
- [x] 2.2 `openspec validate be-stack-and-practice-detection --strict`; security pass by inspection (names only, no new reads); archive after merge to `develop`.
