@FR-033 @P4 @project-workforce
Feature: AI employee records
  A local AI employee is created from a role in a team and has no sign-in.
  Reporting cycles are refused and retirement preserves recorded history.

  @FR-033-S1
  Scenario: An employee is created from a role
    Given a scope with a team and a role template
    When a person creates an employee from that role with a name, goal, and backstory
    Then the employee is stored under the scope with the role, team, and status
    And it records the skills and knowledge paths given

  @FR-033-S2
  Scenario: A reporting cycle is refused
    Given an employee "ada" who reports to "grace"
    When a person sets "grace" to report to "ada"
    Then the definition is rejected naming the cycle
    And both employees are unchanged

  @FR-033-S3
  Scenario: Reporting to an inactive employee is refused
    Given a retired employee "grace"
    When a person makes a new employee report to "grace"
    Then the definition is rejected naming the inactive manager
    And the new employee is not written

  @FR-033-S4
  Scenario: Retiring an employee preserves history
    Given an employee with a project, tasks, runs, and evidence
    When a person retires the employee
    Then the status becomes retired
    And the project, tasks, runs, and evidence are still readable

  @FR-033-S5
  Scenario: An employee has no sign-in
    Given a created AI employee
    When the employee record is read
    Then it has no password, e-mail, remote identity, or sign-in field
    And no authentication attempt is possible

  @FR-033-S6
  Scenario: A retired identifier is never reused
    Given a retired employee with identifier "desktop-spec-author-3"
    When a person creates a new employee of the same role
    Then the new employee receives a new identifier
    And the retired identifier still points only to the retired record
