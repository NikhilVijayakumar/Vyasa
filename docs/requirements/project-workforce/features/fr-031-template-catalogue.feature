@FR-031 @P4 @project-workforce
Feature: Reusable template catalogue
  Role templates, task templates, and skills are shared text with validation.
  A skill is never executed by Vyasa.

  @FR-031-S1
  Scenario: A role template is validated and reusable
    Given a scope named "desktop"
    When a person defines a role template with a name, level, goal, responsibility, default skills, and reporting level
    Then the role template is stored under the scope
    And another task can reference it by name

  @FR-031-S2
  Scenario: A role template is missing a required field
    Given a scope named "desktop"
    When a person defines a role template without a goal
    Then the definition is rejected naming the missing goal
    And no role template is written

  @FR-031-S3
  Scenario: A task template is validated
    Given a role template named "spec-author"
    When a person defines a task template with a role, objective, input, output schema, acceptance criteria, stage, kind, and skills
    Then the task template is stored under the scope
    And reading it back returns the same acceptance criteria

  @FR-031-S4
  Scenario: A task template names an unknown role
    Given a scope named "desktop"
    When a person defines a task template whose role is not defined
    Then the definition is rejected naming the unknown role
    And no task template is written

  @FR-031-S5
  Scenario: A skill is shared text and is not executed
    Given a skill with instruction text and an attached file
    When a person saves the skill
    Then the instruction text and file reference are stored
    And Vyasa runs no command from the skill

  @FR-031-S6
  Scenario: A skill is referenced by a task template
    Given a skill named "okf-capture"
    When a task template lists that skill
    Then the task template records the reference
    And the skill content is unchanged
