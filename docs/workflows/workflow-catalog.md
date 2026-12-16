# Vyasa workflow catalog

Status: proposal for discussion, 2026-12-14. Nothing here is final. Companion files: [workflow-details.md](workflow-details.md), [plan-template.md](plan-template.md), [teams.md](teams.md), [expert-checks.md](expert-checks.md), [graph-catalog.md](graph-catalog.md), [governance.md](governance.md), [review-response.md](review-response.md).

## 1. Purpose

Unlike Dhi (advice to directors), Vyasa engineering has two duties:

1. **Keep the four frameworks healthy:** managed, updated and secure.
2. **Keep applications true to them:** each app uses a framework's architecture, components and rules as that framework intends.

## 2. The frameworks

| Framework | Domain | What it expects of an app (from its documents) |
|---|---|---|
| AdharaSutra | Python CLI, Electron bridge | An `Application` with registered actions, layer boundaries, managed connectors, managed jobs and state |
| Amsha | CrewAI agents | Agents and tasks defined in YAML, tools and skills declared by name |
| Astra | React and Electron architecture | MVVM (repository, view model, view), `AppStateHandler`, `ApiService` on web, `IpcService` on Electron |
| Prati | UI components and design system | Prati components, design tokens, light and dark themes, `LanguageProvider` for localization |

## 3. Where things live

| Piece | Role |
|---|---|
| Samanvaya | Defines the workflows, steps, people, QA and audit |
| Yojana | Epics, stories, tasks, sprints and every plan |
| Studio database (data folder) | Teams, workflows, templates, work log. Backed up by Smriti |
| Vyasa | Scans repositories and checks them against framework rules |
| Framework repositories | Own their rules and documents |

## 4. All planned workflows

"In Samanvaya" means a draft is in the local data today. None has been run by an AI employee.

| ID | Workflow | Family | When | In Samanvaya |
|---|---|---|---|---|
| F1 | Framework change | Framework | New capability or fix in a framework | Draft, one per framework |
| F2 | Framework security audit | Framework | Monthly, and on a new advisory | No |
| F3 | Version and dependency update | Framework | Monthly, and on release | No |
| F4 | Framework rule management | Framework | An audit finds something no rule catches | No |
| F5 | Framework documentation upkeep | Framework | After F1 or F3 | No |
| A0 | Feature setup | Application | Every new feature | No |
| A1 | Static web (React) | Application track | Chosen in A0 | Draft |
| A2 | Desktop app (Electron) | Application track | Chosen in A0 | Draft |
| A3 | Python CLI | Application track | Chosen in A0 | Draft |
| A4 | Agent backend (Amsha) | Application track | Chosen in A0 | Draft |
| A5 | Integration | Application | Two or more tracks connect | Draft |
| A6 | Existing project assessment | Application | First work on an existing repository | Draft |
| A7 | Conformance sweep | Application | Weekly, and after F3 | No |
| A8 | Defect or small change | Application | A bug or a change with no new contract | No |

`Feature proposal` (draft, need, design and technical review; the product owner says share or drop) is in Samanvaya. A shared one goes to Dhi's `Product proposal review`: Operations and the CEO question it, the product's owner and architect answer, the CEO passes or dismisses it, and any one director approves or declines. An approved proposal becomes a `Build:` story in the product's project.

The assessments' evidence step also runs `vyasa principles <repository>`.

### Assessment workflows

A quality team finds, plans, fixes and verifies, without waiting for a new feature. All four have the same shape and are drafts in Samanvaya. None is scheduled.

| Workflow | Led by | Covers |
|---|---|---|
| Assessment: Security | Security Lead | CLI, agents, frontend, data |
| Assessment: Design | Design Lead | Components, color, typography, spacing, localization, navigation, aesthetics, accessibility, performance |
| Assessment: Maintenance | Maintenance Lead | Dependencies, languages, CrewAI, releases |
| Assessment: Architecture | Software Architect | Layers, contracts, state, agent configuration, structure, dependency graph |

### Proposed additions

| ID | Workflow | Purpose | Priority |
|---|---|---|---|
| F6 | Framework regression | Test a framework change against consuming apps | P0 |
| F7 | Framework deprecation | Retire a public interface safely | P1 |
| F8 | Framework performance | Measure and improve | P1 |
| A9 | Application setup | New repository with a framework baseline | P0 |
| A10 | Application release | Build, package, verify, release | P0 |
| A11 | Application upgrade | Move to a new framework version | P0 |
| A12 | Technical debt | Improve code without changing behaviour | P1 |
| A13 | Data and schema migration | Change stored data with a way back | P0 |
| A14 | Production defect and recovery | Diagnose and restore | P1 |
| E1 | Engineering health assessment | One view across repositories | P0 |
| E2 | Root cause analysis | Why a failure repeats | P0 |
| E3 | Engineering improvement | Improve rules, skills, knowledge, workflows | P0 |
| E4 | Employee benchmarking | What each employee and model can do | P0 |
| E5 | Workflow optimization | Fewer tasks and tokens | P1 |
| E6 | Knowledge maintenance | Keep documents accurate | P1 |

None of these is defined in Samanvaya.

## 5. How they connect

```mermaid
flowchart LR
  F1[F1 Framework change] --> F5[F5 Docs] --> F3[F3 Version update]
  F2[F2 Security audit] --> F1
  F3 --> A7[A7 Conformance sweep]
  A7 -->|violation| A8[A8 Small change]
  A7 -->|missing rule| F4[F4 Rule management]
  F4 --> A7
  A6[A6 Assessment] --> A0[A0 Feature setup]
  A0 --> A1 & A2 & A3 & A4
  A1 & A2 & A3 & A4 --> A5[A5 Integration]
```

## 6. Rules that hold everywhere

1. Every step is planned, implemented and verified. Only the first coordination by the Business Analyst and Scrum Master needs no plan.
2. A plan has at most 3 rounds, then the owner decides.
3. A plan with open items cannot be approved.
4. Nobody verifies their own work.
5. Deterministic checks run first. Employees judge only what a check cannot.
6. A feature is a sprint. It is measured in tokens per model, not in weeks.
7. Framework rules live in the framework repository.
