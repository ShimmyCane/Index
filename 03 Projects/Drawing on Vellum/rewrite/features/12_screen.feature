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
    Then one bar above the tools shows <actions>
    And no other bar is showing

    Examples:
      | thing            | actions                       |
      | a sheet          | See through, Lay over, Cut, ⤢ |
      | a print set      | Flip, Snip, Trace, Pull page  |
      | a picture        | Width, Opacity, Order, Remove |
      | lines            | Copy, Group, Style, Delete    |
      | a 3-D view       | Versions, Pin, Animate, Save  |

  @option-5
  Scenario: Big enough to touch
    Then every button is at least 44 by 44 pixels on an iPad

  @option-8
  Scenario: On a phone
    When I open a project on a phone
    Then I can look, flip prints, talk and leave a note
    And drawing tools are put away
