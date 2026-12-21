Feature: Diet targets for losing fat while gaining muscle
  As someone who wants to lose fat and build muscle
  I want daily calorie and macro targets worked out from my profile
  So that I know roughly how much to eat, within safe limits

  Scenario Outline: Resting energy uses the Mifflin-St Jeor equation
    Given a <sex> profile aged <age> years, <height> cm tall and weighing <weight> kg
    When I calculate my resting energy
    Then my BMR is <bmr> kcal per day

    Examples:
      | sex    | age | height | weight | bmr  |
      | male   | 30  | 180    | 80     | 1780 |
      | female | 30  | 165    | 65     | 1370 |

  Scenario: Daily targets for a moderately active person
    Given a male profile aged 30 years, 180 cm tall and weighing 80 kg
    And my activity level is "moderate"
    When I calculate my diet targets
    Then my daily energy use is 2759 kcal
    And my calorie target is 2350 kcal
    And my protein target is 144 g
    And my fat target is 65 g
    And my carbs target is 297 g
    And each of my 3 meals is about 783 kcal
    And the plan expects a loss of about 0.4 kg per week

  Scenario: The calorie target never drops below resting energy
    Given a female profile aged 50 years, 155 cm tall and weighing 50 kg
    And my activity level is "sedentary"
    And I choose a 20 % calorie deficit
    When I calculate my diet targets
    Then my calorie target is 1060 kcal
    And the target notes it was raised to my resting energy

  Scenario: Weekly loss is capped at 1 % of body weight
    Given a planned deficit of 900 kcal per day for a person weighing 80 kg
    When the weekly loss cap is applied
    Then the deficit is 880 kcal per day

  Scenario Outline: Chosen settings stay inside safe ranges
    Given a male profile aged 30 years, 180 cm tall and weighing 80 kg
    And my activity level is "moderate"
    And I choose a <chosen> % calorie deficit
    And I choose <protein> g of protein per kg
    When I calculate my diet targets
    Then the plan uses a <used> % deficit and <usedProtein> g of protein per kg

    Examples:
      | chosen | protein | used | usedProtein |
      | 35     | 3.0     | 20   | 2.2         |
      | 5      | 1.0     | 10   | 1.6         |
      | 15     | 1.8     | 15   | 1.8         |

  Scenario Outline: Some people are pointed to a professional instead of getting a plan
    Given a <sex> profile aged <age> years, <height> cm tall and weighing <weight> kg
    And my screening answers are "<answers>"
    When I check whether a plan is suitable
    Then a plan is not offered because of "<reason>"

    Examples:
      | sex    | age | height | weight | answers         | reason          |
      | female | 17  | 165    | 60     | none            | under-18        |
      | female | 30  | 165    | 60     | pregnant        | pregnancy       |
      | female | 30  | 165    | 60     | breastfeeding   | breastfeeding   |
      | male   | 30  | 180    | 75     | eating-disorder | eating-disorder |
      | male   | 30  | 180    | 55     | none            | underweight     |

  Scenario: An adult with no screening flags gets a plan
    Given a female profile aged 30 years, 165 cm tall and weighing 65 kg
    And my screening answers are "none"
    When I check whether a plan is suitable
    Then a plan is offered
