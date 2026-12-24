# The new screen. Tests to be written with it. Options 4 to 8 in review.html.
@2.1.0
Feature: More room for the drawing

  @option-4
  Scenario: Panels stay out of the way
    Given no panel is open
    Then the table has the full width of the screen
    When I tap an icon on the rail
    Then its panel opens, and any other panel closes

  @option-4
  Scenario: Settings never cover a field
    Given a panel is open
    Then ⚙️ is still in the lower right, and nothing in the panel is under it

  @option-5
  Scenario Outline: One bar for what is picked
    Given I picked <thing>
    Then one bar at the bottom shows <actions>
    And no other bar is showing

    Examples:
      | thing            | actions                       |
      | a sheet          | See through, Lay over, Cut, ⤢ |
      | a print set      | Flip, Snip, Trace, Pull page  |
      | a picture        | Width, Opacity, Order, Remove |
      | lines            | Copy, Group, Style, Delete    |
      | a 3-D view       | Versions, Pin, Cut, Save       |

  @option-5
  Scenario: Tools on the side of my drawing hand
    When I choose left or right in settings
    Then the tools are on that edge, and the panels on the other

  @option-7
  Scenario Outline: The table I want
    When I choose <table>
    Then the drawings stand out on it

    Examples:
      | table  |
      | sage   |
      | maple  |
      | ivory  |
      | none   |

  Scenario: What I use
    Given I have worked for some days
    When I open "What I use"
    Then I see how often I used each tool and command, and which I never did
    And I can copy that as text
    And nothing I drew or said is in it

  Scenario: Someone new
    Given a person who has no account
    When they open the page
    Then they can try every tool on an example, kept on their device only

  @option-5
  Scenario: Big enough to touch
    Then every button is at least 44 by 44 pixels on an iPad

  @option-8
  Scenario: On a phone
    When I open a project on a phone
    Then I can look, flip prints, talk and leave a note
    And drawing tools are put away
