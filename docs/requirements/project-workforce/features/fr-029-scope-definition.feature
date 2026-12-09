@FR-029 @P4 @project-workforce
Feature: Scope definition
  A person defines a scope with its objective, technologies, teams, and links to indexed projects.
  A scope is stored in Vyasa's own data folder and never changes a repository or a project fact.

  @FR-029-S1
  Scenario: A scope is defined in one workspace
    Given a workspace with no workforce definitions
    When a person defines a scope with an objective and technologies
    Then the scope is written under the workspace workforce folder
    And reading it back returns the same objective and technologies

  @FR-029-S2
  Scenario: A scope needs an objective
    Given a workspace workforce folder
    When a person defines a scope without an objective
    Then the definition is rejected naming the missing objective
    And no scope file is written

  @FR-029-S3
  Scenario: A scope links indexed projects without owning their facts
    Given the index contains an Electron project
    When a person links that project to a scope
    Then the scope records the link
    And reading the project still returns the scanned facts as their owner

  @FR-029-S4
  Scenario: Editing a scope does not touch a repository
    Given a scope linked to a checkout
    When a person edits the scope objective
    Then only the scope file changes
    And the checkout files are unchanged

  @FR-029-S5
  Scenario: A scope is defined offline
    Given the network is blocked and no Chakra package is installed
    When a person defines a scope
    Then the scope is created and read back successfully
    And no network call is attempted

  @FR-029-S6
  Scenario Outline: An unsupported technology is still recorded
    Given a scope with technologies "<technology>"
    When the scope is saved and read back
    Then the technology is preserved as a declaration
    And it is not promoted to a detected project fact

    Examples:
      | technology        |
      | Electron          |
      | Azure Functions   |
      | Godot             |
