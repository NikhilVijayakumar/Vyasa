# Planned templates

Status: proposal. The planning template below extends the one Chakra uses today; the two framework sections are new.

## Planning template (every level, every team)

```markdown
# Plan: <story or step>
## Objective
## How the team understands it
## Frameworks involved and the rules that apply
## Assumptions
## Open items            <!-- must be empty before approval -->
## Approach
## Alternatives considered, and why this one
## Contracts with other tracks
## Risks and limitations
## Who does what (tasks, roles, dependencies)
## Deliverables
## Acceptance criteria (definition of done)
## How it will be verified, and by whom
## Specialist feedback and what was decided
```

## Document templates

| Template | Used by | Stored today |
|---|---|---|
| Requirement | A0, A1 to A4 | Yes |
| Gherkin specification | A1 to A4, F1 | Yes |
| Architecture design | A1 to A4, F1 | Yes |
| Test plan | A1 to A5 | Yes |
| Brownfield assessment | A6 | Yes |
| Contract between tracks | A0, A5 | No: parties, commands or endpoints, request, response, errors, version |
| Security audit report | F2 | No: scope, method, finding, severity, evidence, owner, fix date |
| Version update record | F3 | No: dependency, from, to, apps affected, result, held back and why |
| Framework rule proposal | F4 | No: problem, evidence, check or judgement, false positives, decision |
| Feature proposal: title, problem and who has it, evidence, proposed feature, out of scope, effect, functional, design and technical notes, frameworks and principles affected, cost (tokens per model), risks, success measure, open questions | `Feature proposal` | Yes |
| Verification report | A1 to A8 | No: planned, delivered, status, evidence |

## Added sections for L2 and L3 plans

```markdown
## Repository baseline (starting commit)
## In scope and out of scope
## Impact analysis (files, frameworks, consumers)
## Documents to read
## Runtime assignment (harness, model)
## Estimated tokens
## Permissions needed
## Rollback
## Evidence of completion
## Changes to this plan after approval, and why
```
