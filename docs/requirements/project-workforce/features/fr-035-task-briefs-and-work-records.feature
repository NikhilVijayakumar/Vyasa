@FR-035 @P4 @project-workforce
Feature: Task briefs and work records
  A task brief is bounded and assembled from the employee, template, skills, knowledge, and earlier outputs.
  Work records keep runs, outcomes, evidence, time, and tokens, and nothing is written into a repository.

  @FR-035-S1
  Scenario: A brief assembles the known sources
    Given a task with an employee, a template, skills, knowledge paths, and an earlier output
    When a person requests the brief
    Then the brief contains the employee, template, skills, knowledge paths, OpenSpec context, and earlier outputs

  @FR-035-S2
  Scenario: An oversized earlier output is cut and reported
    Given an earlier output larger than the brief limit
    When a person requests the brief
    Then the brief is cut to the limit
    And it reports what was cut to fit

  @FR-035-S3
  Scenario: Agent output is stored as untrusted data
    Given a run that produced output
    When the result is recorded
    Then the output is marked as untrusted and agent-made
    And it is not treated as instructions

  @FR-035-S4
  Scenario: A run records outcome, evidence, time, and tokens
    Given a task that has run
    When the work record is read
    Then it reports the outcome, evidence, elapsed time, and token count
    And unknown values stay distinguishable from zero

  @FR-035-S5
  Scenario: The first release writes nothing into a repository
    Given a task with a linked checkout
    When a person runs and completes the task
    Then the work record is updated locally
    And no file in the checkout is changed

  @FR-035-S6
  Scenario: A brief includes existing OpenSpec context
    Given an existing OpenSpec change in the workspace
    When a person requests a brief for a specification task
    Then the brief includes the change and its specs
    And the change files are not edited
