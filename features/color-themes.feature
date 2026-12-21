Feature: Light and dark colour themes
  As someone using FridgeSaver at different times of day
  I want the app in light or dark colours, or to follow my device
  So that it is comfortable to read

  Rule: The chosen theme decides the colours, and "System" follows the device

    Scenario Outline: Resolving the theme
      Given my theme choice is "<choice>"
      And my device prefers <device> colours
      Then the app shows the "<shown>" theme

      Examples:
        | choice | device | shown |
        | system | dark   | dark  |
        | system | light  | light |
        | light  | dark   | light |
        | dark   | light  | dark  |

    Scenario: A new visitor follows the device
      Given I have never chosen a theme
      Then my theme choice is read as "system"

    Scenario: The choice is remembered
      Given I choose the "dark" theme
      When I come back later
      Then my theme choice is read as "dark"

    Scenario: A broken saved value falls back to the device
      Given the saved theme choice is "purple"
      Then my theme choice is read as "system"

    Scenario: Storage that can't be used doesn't break the app
      Given the browser blocks storage
      When I choose the "dark" theme
      Then my theme choice is read as "system"
      And no error is shown

  Rule: Both themes are readable

    Scenario Outline: Chart text and marks stand out from the background
      Given the "<theme>" theme
      Then chart labels have a contrast of at least 4.5 to 1 with the background
      And chart bars and lines have a contrast of at least 3 to 1 with the background

      Examples:
        | theme |
        | light |
        | dark  |
