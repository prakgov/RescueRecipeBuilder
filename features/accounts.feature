Feature: Accounts that keep my diet plan, progress and permission choices
  As a FridgeSaver user
  I want an account protected by a password
  So that my diet plan, progress and permission choices are saved and private

  Accounts live on this device only. Each account's data is encrypted with a
  key made from its password, so nothing readable is left in browser storage.

  Background:
    Given a fresh device

  Scenario: Create an account and sign back in later
    When I create an account "alex" with password "correct horse"
    And I sign out
    And I sign in as "alex" with password "correct horse"
    Then I am signed in as "alex"

  Scenario: A wrong password or an unknown name gets the same answer
    Given an account "alex" with password "correct horse"
    When I sign in as "alex" with password "wrong horse"
    Then sign-in fails with "invalid-credentials"
    When I sign in as "sam" with password "correct horse"
    Then sign-in fails with "invalid-credentials"

  Scenario: Account names are unique regardless of letter case
    Given an account "alex" with password "correct horse"
    When I try to create an account "Alex" with password "another one"
    Then account creation fails with "username-taken"

  Scenario Outline: Weak passwords and odd names are refused
    When I try to create an account "<name>" with password "<password>"
    Then account creation fails with "<error>"

    Examples:
      | name         | password      | error            |
      | alex         | short         | weak-password    |
      | a            | correct horse | invalid-username |
      | has space    | correct horse | invalid-username |

  Scenario: Saved data is unreadable without the password
    Given an account "alex" with password "correct horse"
    And I have agreed to store health data
    When I save a diet plan with a calorie target of 2350 kcal
    Then browser storage does not contain "2350"
    When I sign out
    And I sign in as "alex" with password "correct horse"
    Then my diet plan has a calorie target of 2350 kcal

  Scenario: A new account starts with the most private permission choices
    When I create an account "alex" with password "correct horse"
    Then health data storage is "off"
    And camera access is "ask"
    And online barcode lookup is "off"

  Scenario: Permission choices are remembered between sign-ins
    Given an account "alex" with password "correct horse"
    When I set camera access to "allowed"
    And I set online barcode lookup to "on"
    And I sign out
    And I sign in as "alex" with password "correct horse"
    Then camera access is "allowed"
    And online barcode lookup is "on"

  Scenario: A diet plan can only be saved after agreeing to store health data
    Given an account "alex" with password "correct horse"
    When I try to save a diet plan with a calorie target of 2350 kcal
    Then saving fails with "health-consent-required"

  Scenario: Withdrawing health data consent removes the plan and progress
    Given an account "alex" with password "correct horse"
    And I have agreed to store health data
    And I save a diet plan with a calorie target of 2350 kcal
    And I log a weigh-in of 80 kg on "2026-12-01"
    When I set health data storage to "off"
    Then I have no diet plan
    And I have no weigh-ins

  Scenario Outline: The camera choice decides what happens on "Snap a meal"
    Given an account "alex" with password "correct horse"
    When I set camera access to "<choice>"
    Then snapping a meal will "<action>"

    Examples:
      | choice  | action               |
      | ask     | ask-first            |
      | allowed | open-camera          |
      | never   | offer-photo-upload   |

  Scenario: Deleting an account needs the password and removes everything
    Given an account "alex" with password "correct horse"
    When I try to delete the account with password "wrong horse"
    Then deleting fails with "invalid-credentials"
    When I delete the account with password "correct horse"
    Then browser storage is empty
    And signing in as "alex" with password "correct horse" fails with "invalid-credentials"
