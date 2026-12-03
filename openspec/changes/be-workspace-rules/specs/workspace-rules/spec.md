## Purpose

Let a workspace define its own agent-judged rules, approve them as a workflow, and store the agent's untrusted results per repository.

## ADDED Requirements

### Requirement: Rule definition

The system SHALL keep each workspace rule as an OKF markdown file `<data>/rules/<workspace-key>/<rule-id>.md` with `type: Rule`, holding an id, a title, a severity (`action`, `attention` or `info`), what it applies to, its agents and its ordered tasks, and SHALL write nothing into a workspace or repository.

#### Scenario: Save a valid rule

- **GIVEN** a configured workspace root
- **WHEN** `rule.save` receives a rule with two agents and two tasks each given to one of them
- **THEN** the file is written in the data folder and the rule is listed as `draft`

#### Scenario: Reject an invalid rule

- **WHEN** `rule.save` receives an id with spaces, no agents, 7 agents, a repeated agent id, an agent without a role or a goal, no tasks, 13 tasks, a task without a title or description, a task given to an unknown agent, or an `applies_to` entry with symbols other than `+ # . _ - space`
- **THEN** it fails with `INVALID_INPUT` naming the field and writes nothing

#### Scenario: Unknown workspace

- **WHEN** `rule.save` names a root that is not configured
- **THEN** it fails with `INVALID_INPUT` and writes nothing

### Requirement: Agents and tasks of a rule

The system SHALL accept in a rule: an id of lowercase letters, digits and hyphens (at most 64 characters), `applies_to` of at most 12 technology or language names (empty meaning every repository), 1 to 6 agents each with a unique id, a role, a goal and an optional backstory, and 1 to 12 ordered tasks each with a title, a description and the id of the agent who performs it.

#### Scenario: Limits are enforced

- **WHEN** a rule has 7 agents, 13 tasks, or 13 `applies_to` entries
- **THEN** `rule.save` fails with `INVALID_INPUT` and writes nothing

### Requirement: Applicability

The system SHALL run a rule only on repositories it applies to: a rule applies to a repository when its `applies_to` is empty or names a technology or language (case-insensitive) that the repository has. `rule.run.plan` SHALL create runs only for applicable repositories and report how many rule and repository pairs were not applicable, and `rule.results` SHALL list a row for a rule only for the repositories it applies to.

#### Scenario: Only applicable repositories run

- **GIVEN** a workspace of two Python repositories, one of them also using Electron, and rules for `electron`, for `python` and for every repository
- **WHEN** a plan is made for all three rules
- **THEN** it has 5 runs and 1 pair not applicable, and the Electron rule has a result row for the Electron repository only

#### Scenario: No match

- **GIVEN** a rule that applies to a technology no repository has
- **THEN** the plan has no runs for it and every pair counts as not applicable

### Requirement: Components of a repository

The system SHALL tell the agent of an evaluation run, when the repository has several components, each component's folder and technologies, and SHALL instruct it to map the code base of each component separately and apply the rule only to the components that match what the rule applies to, naming the component in each finding. A repository with one component SHALL get no such map.

#### Scenario: Monorepo

- **GIVEN** a repository with a `UI` component using electron and react and a `CLI` component using pydantic, and a rule for `electron`
- **WHEN** the agent reads its task
- **THEN** the task lists `UI: electron, react` and `CLI: pydantic` and says to map each component separately and apply the rule to the matching ones

#### Scenario: Single component

- **GIVEN** a repository with one component
- **THEN** the task has no component map

### Requirement: The crew in the task

The system SHALL give the agent of a run the rule's agents and tasks as one crew in a single session: each persona with its role, goal and backstory, then the tasks in order, each marked with the persona who performs it.

#### Scenario: Personas and tasks reach the agent

- **WHEN** the agent reads the task of an evaluation run
- **THEN** it lists every persona and every task in order with the role of its persona

### Requirement: Approval bound to one version

The system SHALL treat a rule as approved only when a stored approval matches the hash of its current file. `rule.approve` SHALL require the hash the caller saw and SHALL fail when it differs from the current one. Any change to the file SHALL make the rule `draft` again without any other action.

#### Scenario: Approve what was seen

- **GIVEN** a draft rule with hash H
- **WHEN** `rule.approve` is called with H
- **THEN** the rule is listed as `approved` with the approval time

#### Scenario: Edit withdraws approval

- **GIVEN** an approved rule
- **WHEN** `rule.save` stores a changed version
- **THEN** the rule is `draft` and cannot be planned for a run

#### Scenario: Approving a stale hash

- **GIVEN** a rule changed after the caller read it
- **WHEN** `rule.approve` is called with the old hash
- **THEN** it fails with `INVALID_INPUT` and the rule stays `draft`

### Requirement: Authoring by an agent

The system SHALL support an author run: given a workspace and a plain description, it creates a run of kind `author`; the agent reads its task (the description, the workspace context and the rule format: applicability, agents and tasks) with `vyasa rule task <run>` and submits a draft rule with `vyasa rule submit <run>`; the system validates the draft as a rule and saves it as a draft, never approved.

#### Scenario: Draft handed back

- **GIVEN** a running author run
- **WHEN** the agent submits a valid rule
- **THEN** it is saved as `draft` and the run is `submitted`

#### Scenario: Draft overwrites nothing silently

- **GIVEN** a rule with the submitted id already exists
- **WHEN** the agent submits a draft with that id
- **THEN** the submission fails with `INVALID_INPUT` and the existing rule is unchanged

### Requirement: Plan, consent and runs

The system SHALL start evaluation runs only from a plan, which reports the approved rules, the selected repositories, the agent, the number of runs, and how many repositories are skipped because their latest result for that rule version is fresh. `rule.run.start` SHALL require a plan id, create one queued run per repository and rule, and run them one at a time; `rule.run.cancel` SHALL stop the queue.

#### Scenario: Plan counts

- **GIVEN** 2 approved rules, 10 repositories, 3 with a fresh result for one rule
- **WHEN** `rule.run.plan` is called for all
- **THEN** it reports 17 runs and 3 skipped, and starts nothing

#### Scenario: Not approved

- **WHEN** a plan names a draft rule
- **THEN** it fails with `RULE_NOT_APPROVED` and creates nothing

#### Scenario: Start needs a plan

- **WHEN** `rule.run.start` is called with an unknown or already used plan id
- **THEN** it fails with `INVALID_INPUT` and creates nothing

#### Scenario: One at a time and cancel

- **GIVEN** a started plan with 5 queued runs
- **THEN** at most one run is `running`
- **WHEN** `rule.run.cancel` is called
- **THEN** queued and running runs become `cancelled`

### Requirement: Agent hand-back through the command line

The system SHALL give a running run's task through `vyasa rule task <run>` and accept the answer once through `vyasa rule submit <run>` as JSON with a `verdict` (`pass`, `fail`, `unknown`), an optional `score` (0 to 100) and at most 50 findings (`severity`, `title`, optional `location` and `evidence`, `recommendation`). Text SHALL be length-capped and stripped of control and bidirectional characters, and a run that is not `running` SHALL accept nothing.

#### Scenario: Valid submission

- **GIVEN** a running evaluation run
- **WHEN** a valid answer is submitted
- **THEN** the run is `submitted` and the result is stored with the rule hash, agent and time

#### Scenario: Invalid or oversized answer

- **WHEN** the verdict is `maybe`, there are 51 findings, or a field exceeds its cap
- **THEN** the submission fails with `INVALID_INPUT` and the run stays `running`

#### Scenario: Second submission

- **GIVEN** a `submitted` run
- **WHEN** another answer arrives
- **THEN** it fails with `RUN_CLOSED` and the stored result is unchanged

### Requirement: Results are agent-made and untrusted

The system SHALL report each result as `source: agent`, with the rule hash it was made under, SHALL never mark it verified by a person, SHALL mark it `stale` when the repository's last activity is later than the submission time, and SHALL mark it `outdated` when the rule has changed since. A repository with no result for an approved rule SHALL be `unknown`, never `pass`.

#### Scenario: Stale

- **GIVEN** a result submitted on day 1 and a commit on day 3
- **THEN** `rule.results` reports it `stale`

#### Scenario: Never run

- **GIVEN** an approved rule never run for a repository
- **THEN** its verdict is `unknown` with no findings

### Requirement: Local and explicit

The system SHALL keep rules, approvals, runs and results machine-local, never synchronize them, and change them only through explicit `rule.*` operations; queries SHALL never start an agent or a run.

#### Scenario: Query is read-only

- **WHEN** `rule.list` or `rule.results` is called
- **THEN** no run is created and no file is written

### Requirement: Workspace profile

The system SHALL keep per workspace a profile of three human-written parts: a focus (at most 1000 characters), what to look at and why (at most 2000), and the agents the workspace needs (at most 8 names). `workspace.list` SHALL return them, `workspace.set_profile` SHALL change them only for a configured root, and an agent's task for a rule or a rule draft SHALL begin with the focus and the what-and-why when any was written.

#### Scenario: Set and list

- **WHEN** `workspace.set_profile` stores a focus, a what-and-why and two agents
- **THEN** `workspace.list` returns them for that workspace, with duplicate agents collapsed

#### Scenario: Invalid profile

- **WHEN** a text exceeds its limit, an agent name has spaces, or more than 8 agents are given
- **THEN** it fails with `INVALID_INPUT` and the stored profile is unchanged

#### Scenario: Context reaches the agent

- **GIVEN** a workspace with a focus and a what-and-why
- **WHEN** an agent reads the task of an evaluation run or an author run
- **THEN** the task starts with that focus and that what-and-why

#### Scenario: No profile

- **GIVEN** a workspace with nothing written
- **THEN** the task has no context block

### Requirement: Rule from standard input

The system SHALL accept `vyasa rule save --file -` with the rule as JSON on standard input, so an agent in a terminal can save a draft without writing a file.

#### Scenario: Save from stdin

- **WHEN** a valid rule is piped to `vyasa rule save --root R --file -`
- **THEN** it is saved as a draft

### Requirement: The agent may skip a repository

The system SHALL accept the verdict `skipped` from the agent when, after mapping the repository, nothing in it matches what the rule applies to; SHALL tell the agent of a rule with `applies_to` that it may do so; and SHALL treat a skipped result as the rule not applying there, neither judged nor a pass, fail or unknown.

#### Scenario: Skip

- **GIVEN** a rule for `electron` planned on a repository where the agent finds no Electron component
- **WHEN** the agent submits the verdict `skipped` with a finding saying why
- **THEN** the result is stored as `skipped` and the repository is not asked again until it or the rule changes

#### Scenario: A rule for every repository

- **GIVEN** a rule with an empty `applies_to`
- **THEN** its task does not offer the skip

### Requirement: Skills

The system SHALL keep per workspace a library of skills, each a title, a description, instructions and up to 8 attached text files (configuration, YAML, JSON, Markdown, scripts), stored in the data folder, and SHALL let a task list the ids of at most 5 skills it uses. A skill is text for the agent to read: the system SHALL never run anything from a skill.

#### Scenario: Save and list

- **WHEN** `skill.save` stores a skill with instructions and two files
- **THEN** `skill.list` returns it with its files

#### Scenario: Invalid skill

- **WHEN** a file name has a folder part, repeats, or the files exceed 16 KiB each or 64 KiB in all
- **THEN** `skill.save` fails with `INVALID_INPUT` and writes nothing

#### Scenario: Skill in use

- **GIVEN** a rule whose task uses a skill
- **WHEN** `skill.delete` is called for that skill
- **THEN** it fails with `INVALID_INPUT` naming the rules that use it

### Requirement: Skills in the agent's task

The system SHALL give the agent of an evaluation run the instructions and the files of every skill the rule's tasks use, in the order of first use, mark each task with the skills it uses, and tell the agent that scripts are not run by Vyasa. The task of a rule draft SHALL list the skills the workspace has so the agent may name them.

#### Scenario: Skill reaches the agent

- **GIVEN** a task that uses a design-system skill with a tokens file
- **WHEN** the agent reads the task of the run
- **THEN** it contains the skill instructions, the content of the tokens file and the note that Vyasa does not run scripts

### Requirement: Skills are part of a rule's version

The system SHALL include the version of every skill a rule uses in the version that approval is bound to, so that changing such a skill makes the rule a draft again, and SHALL list a rule that uses a skill that does not exist as invalid, not approvable.

#### Scenario: Skill changed

- **GIVEN** an approved rule that uses a skill
- **WHEN** the skill's instructions change
- **THEN** the rule is a draft until approved again

#### Scenario: Missing skill

- **WHEN** a rule names a skill that does not exist
- **THEN** it is listed as invalid with the missing skill named and cannot be planned

### Requirement: Sequential crew

The system SHALL run the tasks of a rule one after another in the order given, never in parallel, and SHALL allow one agent to perform several tasks.

#### Scenario: One agent, three tasks

- **GIVEN** a rule with one agent and three tasks
- **THEN** the agent's task lists the three in order, each as that agent
