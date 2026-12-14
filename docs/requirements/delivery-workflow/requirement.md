# Delivery workflow (draft, not grilled)

How a project is planned, built, verified and timed, by AI employees and people. Scope now: Vyasa (Software company). Companies and divisions exist in the model; Dhi data is out of scope.

## Flow

| Level | Who drafts | Consults (all must agree) | Creates in Yojana |
|---|---|---|---|
| Idea to milestones | Product owner | Project manager | Milestones |
| Milestone to epics, epic to stories | Scrum master | Team leads | Epics, stories in the backlog |
| Story | Business analyst | Team lead | Expanded story, handed to a lead |
| Story to subtasks | Team lead | The team | Tasks, dependencies, sprint |
| Verification | QA lead | Team lead | QA and audit tasks, from the original requirement |

No single employee adds work directly. Each level plans, is challenged, finalises and agrees before anything is created. A refusal redoes the round; after the limit it goes up a level. Whoever cannot follow a plan asks the level above. A sprint is bounded by hours and tokens.

## Plan versus implementation

Each level keeps its approved plan. Closing a task, story, epic or milestone requires a verification that compares the result with that plan and its acceptance criteria, by someone other than the author.

## QA tasks

QA adds its own tasks per story as they apply: regression, security, performance, API contract, integration, UI (navigation, color and contrast, aesthetics, placement, localization, light and dark). `vyasa conform` runs first; employees judge only what it cannot.

## Per technology

| Technology | Framework | Rules checked today | Extra QA |
|---|---|---|---|
| Python CLI | AdharaSutra | none yet | API contract, integration |
| AI agents | Amsha (CrewAI) | none yet | benchmark, prompt-injection security |
| Desktop app | Astra + Prati | Node access in renderer, raw MUI, hard-coded color, language keys | UI checks, HTML prototype before implementation |

## Sprints and attribution

A sprint is a feature: one story or epic, not a fixed number of weeks. It is bounded and measured in tokens, per model. Each run records employee, harness, model, tokens and the user who ran it. Duration is kept where the log has it but plans and limits do not depend on it.

## Planning rounds

Planning is devolved: no single role writes all the tasks. The lead plans the handed-over story with their senior employees, QA does the same for verification. Every task is planned by the employee who will do it. At most 3 rounds, then the owner decides; only an approved plan is executed. Every draft, challenge and decision is recorded in Yojana, so people can see what the AI understood and verify the result against it.

## Feedback from the employee

With each run the employee reports what was confusing in its persona, instructions or task, missing skills, missing tools, and difficulty (1-5). Analytics only: it never changes the work.

## Documents

There is no separate OpenSpec or knowledge process once this flow runs. Each repository keeps its own documents in OKF format; planning, implementation and verification are checked against them and tracked in Yojana.

## Staff

Riddhi manages company staff (AI employees) now. Dhi (group level) later.

## What exists and what is missing

From reading module descriptions and columns in Chakra's backend; behavior not run or tested.

Exists: the planning levels, consultation and agreement (`planning.py`); milestones, epics, stories, tasks, work log (`studioprojects.py`); sprints (`sprint-*`, `delivery.py`); QA measures, sign-off and feedback (`qa.py`); human handover and review timing (`handover.py`, `review.py`); divisions on projects; a 3-round planning limit (`policy.py`); the employee self-report and a difficulty score from run logs (`promptnotes.py`, `evolve.py`).

Missing or unconfirmed:
1. The work log has no column for the **user** who ran the harness.
2. Plan-versus-implementation: built for stories planned through the lead's task plan (a `plan_check` task; the story cannot close until it matches; epics and milestones need their children done). Not yet covered: stories built by a product workflow, and checking an epic or milestone against its own plan.
3. Standard QA task templates for the check types above (unconfirmed).
4. Per-technology workflow templates that include `vyasa conform`.
5. A Vyasa screen for frameworks, rules, workflows, tokens and self-reports.
6. The self-report is asked on local-model runs (`lmstudio.py`); other harness paths are unconfirmed.

## Open decision

Vyasa has its own local `workforce` planning and sprints beside Chakra's studio. Recommendation: Chakra studio is the single engine and Yojana data; Vyasa reads and drives it through the existing Chakra sync, and no new planning features go into Vyasa's local copy.
