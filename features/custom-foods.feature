Feature: Add my own foods
  As someone logging meals with FridgeSaver
  I want to add a food the app doesn't list
  So that I can still estimate a photo of it and log it in my diary

  Background:
    Given a signed-in account with health data on

  Rule: Adding, changing and removing my foods

    Scenario: Adding a food
      When I add the food "Jollof Rice" with 160 kcal, 3.5 g protein, 4 g fat and 28 g carbs per 100 g, served as a "heap"
      Then my foods list "jollof rice"
      And "jollof rice" is offered for "Snap a meal"

    Scenario: Names are tidied
      When I add the food "  Egusi   Soup " with 180 kcal, 8 g protein, 14 g fat and 6 g carbs per 100 g, served as a "chunky"
      Then my foods list "egusi soup"

    Scenario Outline: Foods that can't be added
      When I try to add the food "<name>" with <kcal> kcal, <protein> g protein, <fat> g fat and <carbs> g carbs per 100 g, served as a "<shape>"
      Then the food is refused with "<error>"
      And I have no foods of my own

      Examples:
        | name        | kcal | protein | fat | carbs | shape  | error              |
        |             | 100  | 1       | 1   | 1     | heap   | food-name-required |
        | rice        | 130  | 2.7     | 0.3 | 28    | heap   | food-exists        |
        | jollof rice | 950  | 3       | 4   | 28    | heap   | invalid-kcal       |
        | jollof rice | -5   | 3       | 4   | 28    | heap   | invalid-kcal       |
        | jollof rice | 160  | -1      | 4   | 28    | heap   | invalid-macros     |
        | jollof rice | 160  | 50      | 40  | 30    | heap   | invalid-macros     |
        | jollof rice | 160  | 3       | 4   | 28    | puddle | invalid-shape      |

    Scenario: The same name can't be added twice
      Given I have added the food "jollof rice" with 160 kcal per 100 g
      When I try to add the food "Jollof rice" with 170 kcal, 3 g protein, 4 g fat and 28 g carbs per 100 g, served as a "heap"
      Then the food is refused with "food-exists"

    Scenario: Changing a food
      Given I have added the food "jollof rice" with 160 kcal per 100 g
      When I change "jollof rice" to 175 kcal per 100 g
      Then "jollof rice" has 175 kcal per 100 g

    Scenario: Removing a food keeps what I already logged
      Given I have added the food "jollof rice" with 160 kcal per 100 g
      And I have logged 200 g of "jollof rice" in my diary
      When I remove the food "jollof rice"
      Then I have no foods of my own
      And my diary still has 200 g of "jollof rice" at 320 kcal

  Rule: My foods work like the built-in ones

    Scenario Outline: Estimating a photo of my food
      Given I have added the food "jollof rice" with 160 kcal per 100 g, served as a "<shape>"
      When a photo shows a 26 cm plate 520 pixels across, seen from straight above, with the food covering 20000 pixels
      And I say the food is "jollof rice"
      Then the portion is about <grams> g, between <low> and <high> g
      And it is about <kcal> kcal

      Examples:
        | shape | grams | low | high | kcal |
        | heap  | 100   | 70  | 130  | 160  |
        | flat  | 79    | 55  | 102  | 126  |

    Scenario: Typing my food in the diary uses my numbers, not a built-in food's
      Given the diary reads "jollof rice" as the built-in food "rice"
      When I add the food "jollof rice" with 160 kcal, 3.5 g protein, 4 g fat and 28 g carbs per 100 g, served as a "heap"
      Then the diary reads "jollof rice" as my food "jollof rice"
      And 250 g of it is 400 kcal

  Rule: My foods are private like the rest of my account

    Scenario: Saved encrypted with my account
      Given I have added the food "jollof rice" with 160 kcal per 100 g
      When I sign out and sign back in
      Then my foods list "jollof rice"
      And the device's storage doesn't contain "jollof"
