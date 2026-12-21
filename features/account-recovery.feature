Feature: Recover an account with offline recovery codes
  As someone who might forget my password
  I want a set of one-time recovery codes I can keep offline
  So that I can set a new password without losing my plan and progress

  Each account has 8 recovery codes. A code works once; after it is used it
  is replaced by a fresh one, so 8 always stay available. Codes are shown
  only when they are made, and are never stored in a readable form.

  Background:
    Given a fresh device

  Scenario: A new account comes with 8 recovery codes
    When I create an account "alex" with password "correct horse"
    Then I am given 8 recovery codes
    And the codes are all different
    And browser storage does not contain any of my recovery codes

  Scenario: Recover with a code and choose a new password
    Given an account "alex" with password "correct horse" and a saved plan of 2350 kcal
    When I sign out
    And I recover "alex" with recovery code 1 and new password "purple staple"
    Then I am signed in as "alex"
    And my diet plan has a calorie target of 2350 kcal
    And signing in as "alex" with password "correct horse" fails with "invalid-credentials"
    And signing in as "alex" with password "purple staple" works

  Scenario: A used code is replaced by a fresh one
    Given an account "alex" with password "correct horse"
    When I sign out
    And I recover "alex" with recovery code 1 and new password "purple staple"
    Then I am given 1 new recovery code
    And the account has 8 recovery codes
    When I sign out
    And I try to recover "alex" with recovery code 1 and new password "another pass"
    Then recovery fails with "invalid-credentials"
    When I recover "alex" with the new recovery code and new password "another pass"
    Then I am signed in as "alex"

  Scenario: The other codes keep working
    Given an account "alex" with password "correct horse"
    When I sign out
    And I recover "alex" with recovery code 1 and new password "purple staple"
    And I sign out
    And I recover "alex" with recovery code 2 and new password "third password"
    Then I am signed in as "alex"

  Scenario Outline: Codes are accepted however they are typed
    Given an account "alex" with password "correct horse"
    When I sign out
    And I recover "alex" with recovery code 1 typed <style> and new password "purple staple"
    Then I am signed in as "alex"

    Examples:
      | style             |
      | in lower case     |
      | without dashes    |
      | with extra spaces |

  Scenario Outline: Failed recoveries change nothing
    Given an account "alex" with password "correct horse"
    When I sign out
    And I try to recover "<name>" with <code> and new password "<password>"
    Then recovery fails with "<error>"
    And signing in as "alex" with password "correct horse" works
    And the account has 8 recovery codes

    Examples:
      | name | code              | password      | error               |
      | alex | a made-up code    | purple staple | invalid-credentials |
      | sam  | recovery code 1   | purple staple | invalid-credentials |
      | alex | recovery code 1   | short         | weak-password       |

  Scenario: A weak new password doesn't use up the code
    Given an account "alex" with password "correct horse"
    When I sign out
    And I try to recover "alex" with recovery code 1 and new password "short"
    And I recover "alex" with recovery code 1 and new password "purple staple"
    Then I am signed in as "alex"

  Scenario: Making a new set of codes retires the old ones
    Given an account "alex" with password "correct horse"
    When I make a new set of recovery codes
    Then I am given 8 recovery codes
    When I sign out
    And I try to recover "alex" with old recovery code 1 and new password "purple staple"
    Then recovery fails with "invalid-credentials"
    When I recover "alex" with recovery code 1 and new password "purple staple"
    Then I am signed in as "alex"

  Scenario: Accounts made before recovery codes get them at the next sign-in
    Given an older account "alex" with password "correct horse" and a saved plan of 2350 kcal
    When I sign in as "alex" with password "correct horse"
    Then I am given 8 recovery codes
    And my diet plan has a calorie target of 2350 kcal
    When I sign out
    And I recover "alex" with recovery code 1 and new password "purple staple"
    Then my diet plan has a calorie target of 2350 kcal
