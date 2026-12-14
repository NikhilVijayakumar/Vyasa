# Governance, employees and improvement

Status: proposal, from [review.md](review.md). Dhi manages Vyasa's employees; company-level governance in Dhi comes later.

## 1. Six responsibilities

Framework engineering, application engineering, governance (standards and contracts), intelligence (repositories, impact, debt), assurance (quality, security, performance, conformance), evolution (learning from failures).

## 2. Who decides

| Decision | Decides | Escalates to |
|---|---|---|
| Implementation detail | Developer | Team lead |
| Story design | Team lead with the team | Software Architect |
| Contract between stacks | Software Architect | Engineering Head |
| Framework rule | Framework lead | Software Architect |
| Framework release | Framework lead and Architect | You, for breaking changes |
| Exception to a rule | Framework lead, recorded with a reason and end date | You, for security rules |
| Accepting a security or data risk | You | — |

Application instructions cannot override a framework's security rules.

## 3. AI employee definition

Identity, responsibility, authority, expertise, skills, knowledge, tools, input contract, output contract, runtimes, benchmark profile, context budget, token and retry budget, permissions, escalation rule, performance history.

The **employee** defines the work. The **execution profile** chooses harness and model (LM Studio, Claude Code, Codex, OpenCode, Antigravity) from task difficulty, measured quality, context size and tokens. Small atomic tasks go to local models.

## 4. Knowledge layers

Organisation, technology, framework, application, project, task, learned. An employee gets only what the task needs. Each document has an owner, version, review status, last check date and the framework version it applies to.

## 5. Learning from failure

| Cause found | Fix |
|---|---|
| Framework gap | New or better rule |
| Knowledge gap | Better document |
| Employee gap | Better skills or instructions |
| Model limit | Different execution profile |
| Workflow gap | Different task sequence |
| Tool gap | New deterministic tool |

Measure the same tasks before and after each fix.

## 6. Health measures

Framework defects and rule coverage; application violations and outdated versions; cycles and boundary violations; stale documents; planned against delivered; first-pass acceptance and rework; tokens and retries; redundant reviews; failed builds and regressions. Unknown is shown as unknown.

## 7. Delivery rules

Agreed. The last column says what the software enforces today.

| Rule | Enforced |
|---|---|
| Planning takes at most 3 rounds, then the owner decides | Yes |
| A plan with open items cannot be approved | Yes |
| A story is done only when its check against the plan passes | Yes |
| A sprint is a story or an epic, measured in tokens per model | Partly |
| Fix at the highest reusable layer: framework before application | No |
| Passed, not checked and not applicable (with a reason) are separate results | Only "not checked" in `vyasa conform` |
| Only the reviewers whose aspect the change touches take part | No |
| Ready before execution: objective, acceptance criteria, affected frameworks, dependencies, verification and documents are known | Only the open items |
| An epic or milestone is audited against its own outcome, not only against its children being done | No |
| Sign-off names the exact document revision; a later change removes it | No |
| Evidence such as scans and screenshots is collected once and shared | No |

## 8. What an employee may do alone

| Action | Authority |
|---|---|
| Inspect, run checks, report findings, draft a plan | Alone |
| Create tasks and make isolated low-risk fixes | Alone, under an approved plan |
| Change shared design tokens | Design Lead and the framework lead |
| Change a framework's public contract | Software Architect and the framework lead |
| Major version migration, significant security risk, production release | You |

The table is a rule for plans and reviews. No permission system enforces it yet.
