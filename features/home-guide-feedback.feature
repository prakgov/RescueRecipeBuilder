Feature: Home page, guide book and feedback
  As someone new to FridgeSaver
  I want a short introduction, a guide I can look things up in, and an easy way to send feedback
  So that I know what the app does, how to use it, and how to tell the makers what to improve

  Rule: The home page introduces the three main features

    Scenario: The three features are introduced
      When I look at the home page features
      Then I see "Recipe builder", "Diet planner" and "Calorie counter"
      And each feature links to a screen of the app
      And each feature links to its section of the guide

  Rule: The guide book covers every screen

    Scenario: Every screen in the menu has a guide section
      When I look at the guide's sections
      Then every screen in the menu is explained in the guide
      And every guide section has a unique link name

    Scenario: The guide explains recovery codes and privacy
      When I look at the guide's sections
      Then the guide has a section about "recovery codes"
      And the guide has a section about "privacy"

  Rule: Feedback goes by email to a placeholder address for now

    Scenario: A complete feedback message
      Given I choose the feedback type "Idea"
      And I write "Please add a shopping list for missing ingredients"
      And I rate the app 4 out of 5
      And I leave "me@example.org" for a reply
      And I agree to include app details
      When I send the feedback
      Then an email is drafted to the feedback address
      And its subject is "[FridgeSaver] Idea: Please add a shopping list for missing…"
      And its body includes "Please add a shopping list for missing ingredients"
      And its body includes "Rating: 4/5"
      And its body includes "Reply to: me@example.org"
      And its body includes "Page:"

    Scenario: App details are left out unless I agree
      Given I choose the feedback type "Bug"
      And I write "The chart is blank"
      When I send the feedback
      Then its body does not include "Page:"
      And its body does not include "Browser:"

    Scenario: Feedback never includes account details
      Given I am signed in as "alex"
      And I choose the feedback type "Bug"
      And I write "Something broke"
      And I agree to include app details
      When I send the feedback
      Then its body does not include "alex"

    Scenario: Special characters survive the email link
      Given I choose the feedback type "Question"
      And I write "Is 50% fat & 2 eggs OK? #recipes"
      When I send the feedback
      Then its body includes "Is 50% fat & 2 eggs OK? #recipes"

    Scenario Outline: Incomplete feedback is not sent
      Given I choose the feedback type "Bug"
      And I write "<message>"
      And I leave "<email>" for a reply
      When I send the feedback
      Then sending fails with "<error>"

      Examples:
        | message          | email          | error            |
        |                  |                | message-required |
        | a long message   | not-an-email   | invalid-email    |
        | 2001 characters  |                | message-too-long |
