@FR-032 @P4 @project-workforce
Feature: Workflow definition
  A workflow is an ordered list of task templates with dependencies and a kind.
  A workflow starts only after approval of its exact version, and any edit withdraws approval.

  @FR-032-S1
  Scenario: A workflow is defined from task templates
    Given a scope with task templates "design", "build", and "ship"
    When a person defines a workflow with those steps in order
    Then the workflow keeps the step order and dependencies
    And it records its kind

  @FR-032-S2
  Scenario: A dependency on a later step is refused
    Given a workflow whose steps are "design" then "build"
    When a person sets "design" to depend on "build"
    Then the definition is rejected naming the later-step dependency
    And the workflow is unchanged

  @FR-032-S3
  Scenario: A dependency on a missing step is refused
    Given a workflow with two steps
    When a person adds a dependency on a step that does not exist
    Then the definition is rejected naming the missing step
    And no workflow is written

  @FR-032-S4
  Scenario: A repeated step key is refused
    Given a workflow with a step key "build"
    When a person adds another step with key "build"
    Then the definition is rejected naming the repeated key
    And the workflow is unchanged

  @FR-032-S5
  Scenario: A task template from another scope is refused
    Given a workflow in scope "desktop"
    When a person adds a task template owned by scope "games"
    Then the definition is rejected naming the owning scope
    And the workflow is unchanged

  @FR-032-S6
  Scenario: An empty workflow is refused
    Given a scope named "desktop"
    When a person saves a workflow with no steps
    Then the definition is rejected naming the missing steps
    And no workflow is written

  @FR-032-S7
  Scenario: An edited workflow cannot start
    Given a workflow approved at one version
    When a person edits a step
    Then the approval is withdrawn
    And an attempt to start the workflow is refused

  @FR-032-S8
  Scenario: An unapproved workflow cannot start
    Given a workflow with valid steps
    When a person tries to start it before approval
    Then the start is refused naming the missing approval
    And no project is created
