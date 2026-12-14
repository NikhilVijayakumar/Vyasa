# Vyasa engineering teams

Status: created in Samanvaya (65 employees). No employee has run a task yet, and a specialist is not yet chosen by the files changed. Checks and tools for each specialist are in [expert-checks.md](expert-checks.md).

Two technologies, four frameworks: **Python** (AdharaSutra for CLI, Amsha for CrewAI agents) and **TypeScript** (Astra for React and Electron architecture, Prati for UI).

## 1. Levels in every framework team

| Level | Responsibility |
|---|---|
| Framework lead | Owns the framework, its rules and releases; decides what correct use is |
| Technology expert | Deep in the language and libraries (Python, CrewAI, TypeScript, Electron); reviews technical choices |
| Aspect specialist | One concern only; runs its checks, adds its own judgement, writes its own report |
| Senior developer | Implements changes to the framework and reviews app implementations |

One specialist has one aspect, so each report is complete and attributable. A person may not verify work they built.

## 2. CLI team (Python, AdharaSutra)

| Role | Looks at |
|---|---|
| AdharaSutra Lead | Framework rules, releases |
| Python Expert | Language use, typing, packaging, dependencies |
| CLI Architecture Specialist | Layers, application and action registration, folder structure |
| Command Contract Specialist | Protocol, arguments, exit codes, error shape |
| Connector and State Specialist | Managed HTTP, external commands, SQLite, jobs, scoped state |
| CLI Security Specialist | Input validation, command execution, secrets, paths |
| CLI Performance Specialist | Start time, memory, long jobs |
| Senior Python Developer | Implementation and review |

## 3. Agent team (Python, CrewAI, Amsha)

| Role | Looks at |
|---|---|
| Amsha Lead | Framework rules, releases |
| CrewAI Expert | Crew and flow design, models, memory |
| Agent Configuration Specialist | Agents and tasks in YAML, naming, reuse, nothing hard-coded |
| Prompt and Persona Specialist | Clear, non-conflicting instructions; reads the employee self-reports |
| Tool and Skill Specialist | Tools and skills declared, least privilege |
| Agent Security Specialist | Prompt injection, data sent to providers, MCP servers |
| Benchmark and Cost Specialist | Output quality, tokens per model |
| Senior Agent Developer | Implementation and review |

## 4. Application architecture team (TypeScript, Astra)

| Role | Looks at |
|---|---|
| Astra Lead | Framework rules, releases |
| TypeScript Expert | Types, build, dependencies |
| React Architecture Specialist | Repository, view model and view separation; state handling |
| Electron Specialist | Bridge and `IpcService` use, process isolation, packaging |
| Frontend Security Specialist | Renderer privileges, IPC surface, content security, dependencies |
| Frontend Performance Specialist | Bundle size, rendering, memory |
| Senior TypeScript Developer | Implementation and review |

## 5. UI and experience team (TypeScript, Prati)

| Role | Looks at |
|---|---|
| Prati Lead | Design system, releases |
| Component Specialist | Components exist and are used as intended |
| Theming and Color Specialist | Tokens, color theory, contrast, light and dark |
| Spacing and Layout Specialist | Spacing scale, alignment, placement, responsive behaviour |
| Localization Specialist | Folder structure, no literal text, complete languages, text fitting |
| Navigation Specialist | Ease of finding things, depth, consistency, keyboard use |
| Aesthetics Specialist | Visual hierarchy and premium look across screens |
| Accessibility Specialist | Roles, focus, contrast, motion |
| UI Prototyper | HTML prototypes from Prati's prototype runtime |
| Typography Expert | Fonts, type scale, hierarchy, readability, writing systems |

## 6. Cross-technology teams

| Team | Members | Contributes |
|---|---|---|
| Coordination | Scrum Master, Business Analyst | Backlog, sequencing, escalation |
| Architecture | Software Architect | Contracts between stacks, cross-framework decisions |
| Repository analysis | Graph Analyst, Naming and Structure Specialist | Dependency graph, folder structure, naming |
| Security | Security Lead | Combines the security specialists' findings |
| Documentation | Documentation Lead, Specification Lead, Gherkin and Diagram Writer, Repository Documentation Specialist, AI Readability Specialist, Documentation Reviewer | Documents that AI employees can read |
| QA | QA Lead, QA Tester, Conformance Auditor | Verification independent of the builders |
| Release | Release Engineer | Versions, dependencies, upgrades |
| Maintenance | Maintenance Lead, Dependency Analyst | What is outdated, what it affects, and whether to update |
| Audit | Audit Lead | Checks the process |

## 7. Size

65 virtual employees exist, including the stack leads and developers. A specialist is called only when the change touches its aspect, chosen from the files changed, so a small change does not pay for 45 reviews.

## 8. Additions from review

These are responsibilities first. Give one its own employee only when its work or knowledge differs enough.

| Responsibility | What it does | Priority | Suggested holder |
|---|---|---|---|
| Engineering Head | Cross-framework priorities and decisions | P0 | New employee |
| Application Lead | Owns one application's implementation | P0 | New, one per application |
| Engineering Intelligence | Graph, impact, technical debt | P0 | Graph Analyst |
| Test Automation | Reusable test tools and regression suites | P0 | New employee |
| Data Architecture | SQLite, schemas, migrations | P0 | New employee |
| AI Execution | Models, task splitting, harness fit | P0 | New employee |
| Engineering Improvement | Repeated failures | P1 | QA Lead |
| Compatibility | Framework and app versions | P1 | Release Engineer |
| Build and Packaging | Executables and installers | P1 | Release Engineer |
| Observability | Errors and logs | P1 | Senior developers |

Framework specialists review how an application uses their framework. The application's own team implements it.
