# Diagrams: Local Project Workforce

C4 views for the whole system are in `knowledge/architecture/c4-system-views.md`. These views answer the questions
specific to this package. Mermaid text; not rendered by any tool in this repository.

## What the workforce layer contains (context view)

```mermaid
flowchart LR
  Person[Person] -->|defines and approves| WF[Vyasa Workforce]
  WF -->|reads facts| IDX[(Project Index SQLite)]
  WF -->|writes definitions| OKF[(Data Folder OKF)]
  WF -->|writes state| ST[(Workforce SQLite)]
  WF -->|opens terminal with brief| HARNESS[Installed Agent Harness]
  HARNESS -->|submits answer through CLI| WF
  WF -->|reads context| KNOW[(OKF Knowledge)]
  WF -->|reads context| SPEC[(OpenSpec Change)]
  WF -.->|optional link only| PROJ[Indexed Projects]
```

## How a scope becomes a briefed task (dynamic view)

```mermaid
sequenceDiagram
  autonumber
  actor Person
  participant WF as Workforce
  participant Def as Definitions (OKF)
  participant Db as Workforce State (SQLite)
  participant H as Agent Harness
  Person->>WF: define scope, teams, stages
  WF->>Def: save validated definitions
  Person->>WF: define roles, tasks, skills, workflow
  WF->>Def: save validated catalogue and workflow
  Person->>WF: create employees
  WF->>Db: save employee records and reporting lines
  Person->>WF: request plan for a workflow
  WF->>Db: read employees and earlier tasks
  WF-->>Person: plan with tasks, assignees, dependencies, gaps
  alt a role has no employee
    WF-->>Person: block and name the missing role
  else every step assigned
    Person->>WF: confirm plan
    WF->>Db: create project, tasks, assignments, dependencies
    WF->>WF: assemble bounded brief
    WF-->>H: open terminal and hand the brief
    H->>WF: submit answer through the CLI
    WF->>Db: store untrusted result, evidence, time, tokens
  end
```

## What is owned where (data view)

```mermaid
flowchart TD
  subgraph Definitions [OKF files in the data folder]
    Scope[Scope]
    Team[Team / Division]
    Stage[Stage]
    Role[Role Template]
    TaskTemplate[Task Template]
    Workflow[Workflow]
    Employee[AI Employee]
    Skill[Skill]
  end
  subgraph State [SQLite index]
    Project[Project]
    Task[Task and dependencies]
    Run[Run]
    Approval[Approval]
    Evidence[Evidence and work record]
  end
  Project -->|instantiates| Workflow
  Project -->|creates| Task
  Task -->|assigned to| Employee
  Task -->|uses| TaskTemplate
  Task -->|briefs with| Skill
  Run -->|belongs to| Task
  Approval -->|covers one version of| Workflow
  Evidence -->|produced by| Run
```

## Boundary with the project index

```mermaid
flowchart LR
  subgraph Vyasa
    Index[Project Index]
    Workforce[Workforce]
  end
  Workforce -->|reads project facts, never writes them| Index
  Index -->|does not depend on the workforce| Workforce
  Workforce -.->|optional link: scope to project| Index
```

The link is optional and read-only: a scope may name indexed projects for coverage, but deleting or changing the
workforce never changes a project fact, and a missing project leaves the scope intact with an unknown coverage state.
