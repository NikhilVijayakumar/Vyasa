## ADDED Requirements

### Requirement: Activity is a decision with a suggestion

The Activity tab SHALL list the repositories whose activity is not marked, each with a suggested mark derived from the last git activity (active within 30 days, inactive after 180 days, no suggestion in between or when git activity is unknown) and the reason, and SHALL let the user mark one repository active or inactive, or apply all suggestions. The rule for an unmarked repository SHALL be informational and SHALL NOT lower health.

#### Scenario: Suggestion

- **GIVEN** an unmarked repository whose last commit was 3 days ago
- **THEN** the suggestion is active, with the reason "last commit 3 days ago"

#### Scenario: No suggestion

- **GIVEN** an unmarked repository with unknown git activity
- **THEN** no suggestion is made and the reason says why

#### Scenario: Mark one

- **WHEN** the user marks a repository active
- **THEN** the mark is saved, the repository leaves the list and the figures update

#### Scenario: Apply suggestions

- **WHEN** the user applies all suggestions
- **THEN** every repository with a suggestion is marked and the others are left unmarked

#### Scenario: Health unaffected

- **GIVEN** a repository that passes every needs-action and attention rule and is unmarked
- **THEN** its health is 100%

### Requirement: Rows open their repositories, and lists say why

In the Health tab the whole row of a rule SHALL open the repositories that fail it, the unknown count SHALL open those that are unknown, and every repository in a drill-down opened from a rule SHALL show the reason it is listed.

#### Scenario: Click anywhere on the row

- **WHEN** the user selects a rule row
- **THEN** the failing repositories are listed

#### Scenario: Reason

- **GIVEN** a repository marked active with no git activity for 214 days
- **WHEN** it is listed under "Marked active but idle"
- **THEN** its reason reads "last git activity 214 days ago"

#### Scenario: Keyboard

- **WHEN** a rule row has focus and the user presses Enter
- **THEN** the same list opens

### Requirement: Stack view

The Technology tab SHALL be named Stack and group repositories by framework or engine, using the main language when no framework or engine is detected, and SHALL offer separate views for libraries and tools and for languages. Each group SHALL state its kind (framework, engine, library, language) and a note SHALL explain how detection works.

#### Scenario: Framework first

- **GIVEN** a repository with React and Vite detected, main language TypeScript
- **THEN** it is listed under React (stack) in the default view and under Vite in libraries and tools

#### Scenario: Fall back to the language

- **GIVEN** a repository with no framework or engine detected and main language Python
- **THEN** it is listed under Python (language)

#### Scenario: Engine

- **GIVEN** a repository with a Godot or Unreal project file
- **THEN** it is listed under that engine

#### Scenario: Nothing detected

- **GIVEN** no framework, engine or language
- **THEN** it is listed under "none detected"

### Requirement: Testing and UI practices

The Practices tab and the Overview adoption chart SHALL include end-to-end tests and, for repositories with a UI, UI mockups; a repository without a UI SHALL show mockups as not applicable. The Health tab SHALL add the info rules "no end-to-end tests" (for repositories with code) and "UI without mockups" (for repositories with a UI). A repository has a UI when a detected technology is a UI, desktop or mobile framework.

#### Scenario: E2E column

- **GIVEN** a repository with a Playwright configuration
- **THEN** Practices shows E2E tests present

#### Scenario: Mockups not applicable

- **GIVEN** a backend-only repository
- **THEN** UI mockups is not applicable and it is not counted in mockup adoption

#### Scenario: UI without mockups

- **GIVEN** a React repository with no mockup folder or file
- **THEN** it fails "UI without mockups" (info)

#### Scenario: Unknown

- **GIVEN** a repository scanned before the backend update
- **THEN** both practices are unknown, never absent
