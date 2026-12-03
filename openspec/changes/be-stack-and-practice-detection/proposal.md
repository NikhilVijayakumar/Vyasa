# Change Proposal: be-stack-and-practice-detection

- **Change ID:** `be-stack-and-practice-detection` — branch `feature/stack-and-practice-detection` (roadmap phase P1)
- **Requirement package:** `docs/requirements/repo-analysis/requirement.md`, section 3a

## Why

On the real index (64 repositories) only 36 have a detected technology and the catalogue has no Electron, desktop, mobile or game-engine entry; Unreal projects are not recognised at all. Language is known but not which one is the main one. There is no marker for end-to-end tests or UI mockups. The dashboard cannot show a stack, nor judge testing or UI practice, from this.

## What Changes

- **stack-detection** (new): the technology catalogue gains entries recognised by **project file names** (exact names or `*.ext` patterns at the checkout root, and one fixed relative path), read from the walk's names only; dependency entries remain. New entries: Electron, Tauri, PySide and PyQt (Qt for Python), React Native, Streamlit, Gradio, Playwright, Cypress, Selenium, Godot, Unreal Engine, Unity, Bevy, pygame. Each category states whether it belongs to the **stack** (framework or engine) or is a library or tool; `technology.list` returns that flag.
- GDScript (`.gd`) is a language; Godot scenes and Unreal assets stay uncounted as other files.
- **project-markers** (modified): two markers, `e2e_tests` and `ui_mockups`, from names only; rules version 3.
- Facts rows (`analysis.repos`) gain `primary_language` (the language with the most files) and the two markers.
- Migration `0016`: `checkout_technologies.detected_by`, and `checkout_markers` rebuilt to allow the new markers.
- Excluded: any UI (change `ui-dashboard-refinements`), detecting game engines from file contents, build-system analysis.

## Knowledge References

- `knowledge/concepts/repository-analysis-facts.md` (updated: stack, e2e tests, mockups)
- `knowledge/concepts/deterministic-extraction.md`, `untrusted-content.md`, `evidence-and-provenance.md`

## Risks

- Project-file names can collide with unrelated files (for example another `project.godot`-like name): a hit is evidence of the technology, reported with its path, never proof of quality.
- Existing observations know none of the new facts until rescanned: they read as unknown, never as absent (markers versioned; technologies are re-derived on scan).
- Mockup and e2e name rules are heuristics: the rule that matched is reported with the paths.

## Open Questions

- Unity is recognised only by `ProjectSettings/ProjectVersion.txt` at the root. Assumed enough; a `.unity` scene alone does not count.
