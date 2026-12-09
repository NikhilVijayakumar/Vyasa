@FR-030 @P4 @project-workforce
Feature: Team and stage definitions
  Teams belong to one scope and stages run in order, each producing a named output.

  @FR-030-S1
  Scenario: A team is defined within a scope
    Given a scope named "desktop"
    When a person adds a team named "electron" to that scope
    Then the team is stored under the scope
    And reading the scope returns the team

  @FR-030-S2
  Scenario: A cross-scope team is refused
    Given a scope named "desktop" and a scope named "games"
    When a person adds the "electron" team from "desktop" to "games"
    Then the definition is rejected naming the owning scope
    And neither scope is changed

  @FR-030-S3
  Scenario: Ordered stages produce a named output
    Given a scope named "desktop"
    When a person defines stages "design" then "build" then "ship"
    Then the stages keep their order
    And each stage names the output it produces

  @FR-030-S4
  Scenario: Duplicate stage positions are refused
    Given a scope with a stage at position two
    When a person adds another stage at position two
    Then the definition is rejected naming the duplicate position
    And the existing stage is unchanged

  @FR-030-S5
  Scenario: A stage needs a name
    Given a scope named "desktop"
    When a person defines a stage without a name
    Then the definition is rejected naming the missing name
    And no stage is written

  @FR-030-S6
  Scenario: A team needs at least one stage
    Given a team named "azure-deploy"
    When a person saves that team with no stages
    Then the definition is rejected naming the empty stage list
    And no team file is written
