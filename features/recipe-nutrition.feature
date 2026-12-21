Feature: Nutrition estimates for recipes
  As someone following a diet plan
  I want calories and macros for each recipe
  So that I can pick meals that fit my targets

  Recipes only list ingredients with loose measures such as "2 cloves" or
  "1 cup", so the app turns each measure into grams, looks the ingredient up
  in a USDA-based table and shows how confident the estimate is.

  Scenario Outline: Measures are turned into grams
    When I weigh "<measure>" of "<ingredient>"
    Then it weighs about <grams> g

    Examples:
      | measure    | ingredient       | grams  |
      | 200g       | Spaghetti        | 200    |
      | 1kg        | Potatoes         | 1000   |
      | 2 tbsp     | Olive Oil        | 27.6   |
      | 1/2 cup    | Peas             | 72     |
      | 1 1/2 cups | Milk             | 370.8  |
      | 3 cloves   | Garlic           | 9      |
      | 2          | Onions           | 220    |
      | 1 large    | Egg              | 62.5   |
      | 8 oz       | Minced Beef      | 226.8  |
      | 1 litre    | Vegetable Stock  | 1000   |
      | 150ml      | Milk             | 154.5  |
      | ½          | Avocado          | 75     |
      | 2 sticks   | Celery           | 80     |
      | 1 can      | Chopped Tomatoes | 400    |
      | 2-3        | Carrots          | 152.5  |
      | 1 tsp      | Cumin            | 2.3    |
      | pinch      | Salt             | 0.5    |
      | 1 handful  | Spinach          | 30     |

  Scenario Outline: Vague amounts are not guessed
    When I weigh "<measure>" of "<ingredient>"
    Then the amount is vague

    Examples:
      | measure    | ingredient   |
      | to taste   | Black Pepper |
      | to serve   | Rice         |
      | for frying | Butter       |

  Scenario Outline: Ingredient names are matched to the nutrition table
    When I look up "<name>"
    Then it matches "<food>"

    Examples:
      | name                  | food        |
      | Red Onions            | onion       |
      | Free-range Eggs       | egg         |
      | King Prawns           | prawns      |
      | Chopped Fresh Parsley | parsley     |
      | Cherry Tomatoes       | tomato      |
      | Chicken Breasts       | chicken breast |

  Scenario: Unknown ingredients are not matched
    When I look up "Unicorn Tears"
    Then nothing matches

  Scenario: A recipe's calories and macros per serving
    Given a recipe for 2 servings with
      | ingredient    | measure  |
      | Chicken Breast | 300g    |
      | Rice          | 150g     |
      | Olive Oil     | 1 tbsp   |
      | Onion         | 1        |
      | Salt          | to taste |
    When I estimate its nutrition
    Then the whole recipe is about 1037 kcal
    And one serving is about 519 kcal with 36 g protein
    And the estimate is 100 % confident

  Scenario: Cooked amounts use cooked values
    Given a recipe for 1 servings with
      | ingredient | measure       |
      | Rice       | 2 cups cooked |
    When I estimate its nutrition
    Then the whole recipe is about 493 kcal

  Scenario: Missing or vague ingredients lower the confidence
    Given a recipe for 4 servings with
      | ingredient          | measure    |
      | Chicken Breast      | 300g       |
      | Onion               | 1          |
      | Dragon Fruit Essence | 2 tbsp    |
      | Butter              | for frying |
    When I estimate its nutrition
    Then the estimate is 50 % confident
    And it is marked as a rough estimate
    And "Dragon Fruit Essence" is listed as not found

  Scenario: The offline sample recipes all get an estimate
    When I estimate every offline sample recipe
    Then every sample recipe is at least 60 % confident
