Feature: Installable app
  As someone who uses FridgeSaver often
  I want to add it to my home screen or desktop
  So that I can open it like any other app

  Rule: The page describes the app to the browser

    Scenario: The manifest has what a browser needs to offer installation
      When I read the web app manifest linked from the page
      Then the app is called "FridgeSaver"
      And it opens in its own window
      And it works from a subfolder such as GitHub Pages

    Scenario Outline: An icon is available for each use
      When I read the web app manifest linked from the page
      Then there is a <size> pixel PNG icon for "<purpose>"

      Examples:
        | size | purpose  |
        | 192  | any      |
        | 512  | any      |
        | 512  | maskable |

    Scenario: iPhones and iPads get a home screen icon
      When I read the page
      Then it links to a 180 pixel Apple touch icon
