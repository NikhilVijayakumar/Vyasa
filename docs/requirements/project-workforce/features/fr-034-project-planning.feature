@FR-034 @P4 @project-workforce
Feature: Project planning
  A person starts a project from an approved workflow by previewing a plan, confirming it,
  and receiving one task per step assigned by role.

  @FR-034-S1
  Scenario: A plan is previewed before anything is created
    Given an approved workflow with three steps
    When a person starts a project from it
    Then a plan lists the tasks, the employee for each role, and the dependencies
    And no project or task is created until the person confirms

  @FR-034-S2
  Scenario: Confirmation creates one task per step
    Given a previewed plan with three steps
    When the person confirms the plan
    Then one task is created per step
    And each task is assigned to the employee for its role

  @FR-034-S3
  Scenario: Dependencies are wired between tasks
    Given a previewed plan where "build" depends on "design"
    When the person confirms the plan
    Then the "build" task depends on the "design" task

  @FR-034-S4
  Scenario: A missing employee blocks the plan
    Given a workflow step whose role has no employee
    When a person starts the project
    Then the plan is blocked and lists the missing role and step
    And no project or task is created

  @FR-034-S5
  Scenario: Repeating the start does not duplicate tasks
    Given a confirmed project for a workflow
    When the person repeats the same start request
    Then the existing tasks are returned
    And no duplicate task is created

  @FR-034-S6
  Scenario: An unapproved workflow cannot be planned
    Given a workflow that is not approved
    When a person starts a project from it
    Then the start is refused naming the missing approval
    And no plan is produced

  @FR-034-S7
  Scenario: A query does not start a project
    Given an approved workflow and an existing project
    When an agent queries the workforce
    Then it receives read-only information
    And no project, task, or run is created
