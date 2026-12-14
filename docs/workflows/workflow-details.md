# Vyasa workflows in detail

Status: proposal for discussion, 2026-12-14.

## 0. The shape of every step

```mermaid
flowchart LR
  P[Lead drafts plan] --> C[Team challenges it] --> Fi[Lead finalises] --> G{All agree and no open item?}
  G -- no, up to 3 rounds --> P
  G -- still no --> O[Level above decides]
  G -- yes --> I[Implement] --> D[Deterministic checks] --> Q[QA by someone else] --> K[Check against plan]
  K -- deviates --> I
```

## F1. Framework change
- **Owner:** the framework's steward lead, with the Software Architect.
- **Inputs:** request or finding, the framework's requirements and architecture documents, the apps that use it.
- **Steps:** impact on apps; requirement and specification; design; architect, security and performance review; implement test first; framework's own tests and `vyasa conform`; update rules (F4) and documents (F5); release.
- **QA:** public API compatibility, one consuming app builds and passes. **Audit:** was every consumer considered.
- **Output:** a release with a migration note.

## F2. Framework security audit
- **Owner:** Security Lead.
- **Steps:** dependency CVE scan (code); secret scan (code); OWASP review of changed code; framework boundaries (Electron bridge, external command execution, prompt injection for Amsha); findings ranked; a task per accepted finding (F1 or A8).
- **Output:** dated report. A finding with no fix date stays open.

## F3. Version and dependency update
- **Owner:** Release engineer with the steward.
- **Steps:** list outdated dependencies and each app's pinned framework version (code); choose what to update; update the framework (F1); open an upgrade task per app; verify each app; record what was held back and why.
- **QA:** each upgraded app builds and passes its tests.

## F4. Framework rule management
- **Owner:** Conformance Auditor with the steward.
- **Trigger:** an audit or review finds a problem no rule catches.
- **Steps:** describe the problem with evidence; decide whether code can check it; write the rule in the framework's `conformance/` folder, or a review checklist item if it needs judgement; run on all apps to measure false positives; steward approves.
- **Note:** AdharaSutra rules extend `adhara verify`, which already has a rule catalog. Do not duplicate it.

## F5. Framework documentation upkeep
- **Owner:** Documentation Lead. **Steps:** compare documents with the release; update in OKF format with diagrams and scenarios; steward and architect review.

## A0. Feature setup
- **Owner:** Business Analyst and Scrum Master, then the Software Architect.
- **Steps:** coordinate with team leads (no plan needed); requirement analysis; choose stacks; **agree the contracts between stacks**; create the epic, one story per stack and one for integration; architect and lead review.
- **Gate:** no open item; every contract has both sides named.

## A1 to A4. Stack tracks
Each track is one story with its own progress. Common steps: requirement, specification (Gherkin and diagrams), design, architect, security and performance review, test plan, implementation, framework conformance, verification, audit, check against plan.

| Track | Implementer | Framework rules | Extra steps | Verification covers |
|---|---|---|---|---|
| A1 Static web | Web React Developer | Astra, Prati | Design review, HTML prototype | Navigation, contrast, themes, localization, accessibility |
| A2 Desktop | Electron React Developer | Astra, Prati, AdharaSutra bridge | Design review, HTML prototype | The above, plus bridge contract, packaging, security |
| A3 Python CLI | Python CLI Developer | AdharaSutra (`adhara verify`) | None | Command contract, exit codes, errors |
| A4 Agent backend | Amsha Developer | Amsha | Benchmark | Output contract, prompt injection, token cost |

## A5. Integration
- **Starts:** after the connected tracks finish. **Owner:** QA Lead.
- **Steps:** test plan from the A0 contracts; run end to end; errors, version match, security, performance, regression; audit.
- **Failure:** the defect goes back to the track that broke the contract.

## A6. Existing project assessment
- **Owner:** Software Architect. **Steps:** scan the repository; identify stacks and framework versions; run conformance; document current behaviour; list documentation gaps and risks; recommend an order of work.

## A7. Conformance sweep
- **Owner:** Conformance Auditor. **Steps:** run the checks on every app (code); group findings; new violation becomes A8; missing rule becomes F4.

## A8. Defect or small change
- **Allowed when:** no new contract, no new screen flow, one track. **Steps:** reproduce; short plan; fix with a test; conformance; verification by another employee; check against plan. Anything larger goes to A0.

## What the software does not do yet
- Project setup, F2 to F5, A7 and A8 are not defined in Samanvaya.
- No schedule starts F2, F3 or A7.
- `vyasa conform` has rules for Prati and Astra only, and does not call `adhara verify`.
- The check against plan covers stories, not epics or milestones.

## Planning depth

| Level | Example | Plan |
|---|---|---|
| L0 mechanical | Missing translation key | A predefined plan: rule, target, expected result |
| L1 atomic | Wrong repository access | Short plan, test, acceptance |
| L2 story | New screen | Full plan |
| L3 milestone or framework change | New state management | Full plan with alternatives, impact and migration |

Every level is recorded and verified. Three rounds is the limit, not the target. Every open item is closed before approval: resolved, accepted as a risk by you, recorded as an assumption, or moved to the backlog.

## Failed verification

The finding goes back to the employee who built that part, not to the whole story. It names the task, aspect, severity, who raised it, evidence (file and issue), what is expected, the rule or reviewer that will confirm it, and attempts so far (at most 3). Only checks that impact analysis says are affected run again.

## Assessment workflows

`evidence, then each specialist, then the lead's corrective plan, then fixes, verification, documents, AI readability, documentation review, audit`

- **Evidence:** `vyasa conform`, `vyasa graph` and the manifests, collected once.
- **Specialists:** each reports only its aspect, or says not applicable and why.
- **Plan:** the lead merges duplicates, names the cause and the highest reusable layer to fix it.
- **Fixes:** one Python task and one TypeScript task.
- **Verification:** by an employee who did not fix it.
- **Start one:** `vyasa team <repo> --add "Assessment: Design"` adds that team to a repository's proposal.
