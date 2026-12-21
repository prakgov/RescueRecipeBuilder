Feature: Food diary and progress
  As someone following a diet plan
  I want to log what I eat and my weight
  So that I can see how each day compares to my targets and whether the plan works

  Background:
    Given my targets are 2350 kcal, 144 g protein, 65 g fat and 297 g carbs

  Scenario: Daily totals add up the day's entries only
    Given I logged these foods
      | date       | meal      | name              | kcal | protein | fat | carbs |
      | 2026-12-21 | breakfast | Porridge with milk | 400  | 18      | 10  | 60    |
      | 2026-12-21 | lunch     | Chicken rice bowl  | 650  | 45      | 15  | 80    |
      | 2026-12-20 | dinner    | Pasta              | 800  | 30      | 20  | 120   |
    When I view the diary for "2026-12-21"
    Then I have eaten 1050 kcal, 63 g protein, 25 g fat and 140 g carbs
    And 1300 kcal remain
    And protein is at 44 % of target
    And the day is "under" target

  Scenario Outline: A day is on track when calories land within 10 % of the target
    Given I logged these foods
      | date       | meal   | name      | kcal   | protein | fat | carbs |
      | 2026-12-21 | dinner | Day total | <kcal> | 140     | 60  | 290   |
    When I view the diary for "2026-12-21"
    Then the day is "<status>" target

    Examples:
      | kcal | status   |
      | 2000 | under    |
      | 2150 | on-track |
      | 2550 | on-track |
      | 2700 | over     |

  Scenario: Logging food needs consent to store health data
    Given I have not agreed to store health data
    When I try to log "Porridge" with 400 kcal on "2026-12-21"
    Then logging fails with "health-consent-required"

  Scenario: Removing a diary entry updates the totals
    Given I logged these foods
      | date       | meal      | name     | kcal | protein | fat | carbs |
      | 2026-12-21 | breakfast | Porridge | 400  | 18      | 10  | 60    |
      | 2026-12-21 | snack     | Biscuits | 300  | 4       | 14  | 40    |
    When I remove "Biscuits" from the diary
    And I view the diary for "2026-12-21"
    Then I have eaten 400 kcal, 18 g protein, 10 g fat and 60 g carbs

  Scenario: Too little data gives no suggestion yet
    Given my weigh-ins are
      | date       | kg   |
      | 2026-12-01 | 80.0 |
      | 2026-12-11 | 79.6 |
    When I ask for a progress suggestion
    Then the suggestion is "not-enough-data"

  Scenario Outline: The app suggests a small change when the trend is off
    Given my resting energy is 1780 kcal and the plan expects 0.37 kg loss per week
    And my weigh-ins are
      | date       | kg   |
      | 2026-12-01 | 80.0 |
      | 2026-12-05 | <w2> |
      | 2026-12-09 | <w3> |
      | 2026-12-15 | <w4> |
    When I ask for a progress suggestion
    Then my weight trend is about <trend> kg per week
    And the suggestion is "<suggestion>" with a new target of <kcal> kcal

    Examples:
      | w2   | w3   | w4   | trend | suggestion | kcal |
      | 80.0 | 80.1 | 80.0 | 0.0   | eat-less   | 2250 |
      | 79.8 | 79.6 | 79.2 | -0.4  | keep       | 2350 |
      | 79.3 | 78.6 | 77.6 | -1.2  | eat-more   | 2450 |

  Scenario: The suggestion never goes below resting energy
    Given my targets are 1060 kcal, 90 g protein, 45 g fat and 70 g carbs
    And my resting energy is 1058 kcal and the plan expects 0.3 kg loss per week
    And my weigh-ins are
      | date       | kg   |
      | 2026-12-01 | 50.0 |
      | 2026-12-08 | 50.0 |
      | 2026-12-15 | 50.0 |
    When I ask for a progress suggestion
    Then the suggestion is "at-bmr-floor" with a new target of 1060 kcal
