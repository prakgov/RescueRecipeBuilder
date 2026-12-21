Feature: Recipes ranked for my diet plan
  As someone losing fat while building muscle
  I want recipes ranked by how well they fit one meal of my plan
  So that I eat enough protein without going over my calories,
  and still use up what's in my fridge

  Background:
    Given each of my meals should have about 783 kcal and 48 g protein
    And these recipes with per-serving estimates
      | name              | kcal | protein | confidence | fridge |
      | Creamy pasta      | 950  | 22      | 0.9        | 0.2    |
      | Chicken rice bowl | 519  | 36      | 1.0        | 0.5    |
      | Lentil curry      | 700  | 30      | 0.8        | 1.0    |
      | Salmon and greens | 760  | 50      | 0.9        | 0.0    |

  Scenario: Recipes are ranked by protein, calories, fridge use and confidence
    When I rank the recipes for my diet
    Then the order is "Lentil curry, Salmon and greens, Chicken rice bowl, Creamy pasta"

  Scenario: Only high-protein recipes
    When I rank the recipes for my diet showing only "high-protein"
    Then the order is "Salmon and greens, Chicken rice bowl"

  Scenario: Only recipes that fit the calories I have left today
    Given I have 720 kcal left today
    When I rank the recipes for my diet showing only "fits-today"
    Then the order is "Lentil curry, Chicken rice bowl"
