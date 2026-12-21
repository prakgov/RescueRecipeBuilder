Feature: Keep me signed in on this device
  As someone using FridgeSaver on my own phone or laptop
  I want to stay signed in between visits
  So that I don't type my password every time, while a forgotten device signs itself out

  Background:
    Given a fresh device
    And an account "alex" with password "correct horse" and a 2350 kcal plan

  Rule: A remembered sign-in lasts until a week without use

    Scenario: Coming back the next day
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I close the app
      And I open the app 1 day later
      Then I am signed in as "alex"
      And my plan is 2350 kcal

    Scenario: Not remembering is the same as before
      Given I sign in as "alex" with "correct horse" without keeping me signed in
      When I close the app
      And I open the app 1 minute later
      Then I am not signed in

    Scenario: Using the app keeps me signed in
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I use the app 6 days later
      And I close the app
      And I open the app 6 days later
      Then I am signed in as "alex"

    Scenario Outline: A week without use signs me out
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I close the app
      And I open the app <later> later
      Then I am <outcome>

      Examples:
        | later            | outcome                              |
        | 6 days 23 hours  | signed in as "alex"                  |
        | 7 days 1 minute  | signed out because I was away a week |

    Scenario: After an automatic sign-out, the password works again and nothing is lost
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I close the app
      And I open the app 8 days later
      Then I am signed out because I was away a week
      And nothing about the remembered sign-in is left on the device
      When I sign in as "alex" with "correct horse" without keeping me signed in
      Then my plan is 2350 kcal

    Scenario: Changes made while remembered are saved
      Given I sign in as "alex" with "correct horse" and keep me signed in
      And I close the app
      And I open the app 2 days later
      When I change my plan to 2200 kcal
      And I close the app
      And I open the app 1 day later
      Then my plan is 2200 kcal

  Rule: Forgetting the device

    Scenario: Signing out forgets the device
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I sign out
      And I open the app 1 minute later
      Then I am not signed in
      And nothing about the remembered sign-in is left on the device

    Scenario: Deleting the account forgets the device
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I delete the account "alex" with password "correct horse"
      And I open the app 1 minute later
      Then I am not signed in
      And nothing about the remembered sign-in is left on the device

    Scenario: Recovering the password forgets the device
      Given I sign in as "alex" with "correct horse" and keep me signed in
      When I recover "alex" with a recovery code and new password "purple staple"
      And I open the app 1 minute later
      Then I am not signed in

  Rule: The remembered sign-in can't be read off the device

    Scenario: Nothing readable is stored
      When I sign in as "alex" with "correct horse" and keep me signed in
      Then the device's storage doesn't contain my password or my plan
      And the key that unlocks the remembered sign-in can't be exported

    Scenario: A browser without a key store just doesn't remember
      Given this browser can't store keys
      When I sign in as "alex" with "correct horse" and keep me signed in
      Then I am told the device can't remember me
      When I close the app
      And I open the app 1 minute later
      Then I am not signed in
