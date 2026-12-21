Feature: Calorie counter from the camera
  As someone tracking what I eat
  I want to point my camera at a barcode or a plate of food
  So that logging a meal is quick, and only happens with my permission

  The photo estimate uses computer vision (OpenCV): the plate's known size
  gives the scale, the food's outline gives its area, and a typical depth
  and density turn that into grams. It is shown as a range that I confirm.

  Rule: The camera only starts with my permission

    Scenario Outline: What "Snap a meal" does
      Given my camera choice is "<choice>"
      And the browser camera permission is "<browser>"
      And this device <has> a camera
      When I tap "Snap a meal"
      Then the app will "<action>"

      Examples:
        | choice  | browser | has         | action           |
        | ask     | prompt  | has         | explain-then-ask |
        | ask     | granted | has         | explain-then-ask |
        | allowed | prompt  | has         | start-camera     |
        | allowed | granted | has         | start-camera     |
        | allowed | denied  | has         | upload-photo     |
        | never   | granted | has         | upload-photo     |
        | allowed | granted | does not have | upload-photo   |

    Scenario: Barcode scanning falls back to typing the number
      Given this browser cannot detect barcodes
      When I choose to scan a barcode
      Then the app will "type-barcode"

  Rule: Barcodes are checked and looked up only when I allow it

    Scenario Outline: Barcode check digits are validated
      When I enter the barcode "<code>"
      Then the barcode is <validity>

      Examples:
        | code          | validity |
        | 4006381333931 | valid    |
        | 4006381333932 | invalid  |
        | 036000291452  | valid    |
        | 12345         | invalid  |

    Scenario: Online lookup is off by default and sends nothing
      Given online barcode lookup is "off"
      When I look up the barcode "4006381333931"
      Then the lookup fails with "lookup-disabled"
      And nothing was sent over the network

    Scenario: A product found in Open Food Facts
      Given online barcode lookup is "on"
      And Open Food Facts knows "4006381333931" as "Oat crunch" with 450 kcal, 9 g protein, 18 g fat and 60 g carbs per 100 g
      When I look up the barcode "4006381333931"
      Then I get "Oat crunch" with 450 kcal per 100 g
      And a 40 g portion is 180 kcal

    Scenario: A product Open Food Facts doesn't know
      Given online barcode lookup is "on"
      And Open Food Facts does not know "4006381333931"
      When I look up the barcode "4006381333931"
      Then the lookup fails with "not-found"

  Rule: Portion size comes from the plate's known size

    Scenario Outline: Estimating a portion from a photo
      Given my plate is 26 cm across
      And the plate shows as an ellipse <major> by <minor> pixels
      And the food covers <area> pixels
      When I estimate the portion as "<food>"
      Then the food covers about <cm2> square cm
      And the portion is about <grams> g, between <low> and <high> g

      Examples:
        | major | minor | area  | food          | cm2 | grams | low | high |
        | 520   | 520   | 40000 | rice          | 100 | 200   | 140 | 260  |
        | 520   | 260   | 20000 | rice          | 100 | 200   | 140 | 260  |
        | 520   | 520   | 40000 | chicken breast | 100 | 158  | 110 | 205  |

    Scenario: The calories are shown as a range
      Given my plate is 26 cm across
      And the plate shows as an ellipse 520 by 520 pixels
      And the food covers 40000 pixels
      When I estimate the portion as "rice"
      Then the calories are between 182 and 338 kcal

    Scenario: No plate found means no guess
      Given no plate was found in the photo
      And the food covers 40000 pixels
      When I estimate the portion as "rice"
      Then the estimate fails with "no-scale"

    Scenario: An outline bigger than the plate is rejected
      Given my plate is 26 cm across
      And the plate shows as an ellipse 520 by 520 pixels
      And the food covers 300000 pixels
      When I estimate the portion as "rice"
      Then the estimate fails with "check-outline"
