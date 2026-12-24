# Tests: smoke.js, smoke_tools.js, smoke_layers.js, test_table.js
@1.7.0
Feature: Drawing with the tools
  As a designer I draw with a Pencil on paper that behaves like paper.

  Scenario: The Pencil draws, a finger moves
    Given "Draw with a finger" is off
    When I drag on a sheet with the Pencil
    Then a line is drawn
    When I drag with a finger
    Then the view moves

  Scenario: Pick up a tool
    When I tap a tool on the table or in the toolchest
    Then it is in my hand
    And each line remembers the tool that drew it

  Scenario: The eraser works through the shield
    Given the erasing shield lies on the sheet
    When I erase across it with the Pencil
    Then only what is under an opening is erased

  Scenario: Undo takes back the last change of any kind
    Given I drew, moved, erased or pasted
    When I press "Undo"
    Then that change is taken back
    And "Redo" puts it back

  Scenario: Rescale from a known length
    Given I measured a length with the scale
    When I press ⇲ and type what it should be
    Then lines, pictures, shading and window are scaled together
    And the sheet says by how much

  Scenario: Shading stays on the back
    When I turn a sheet over and shade it
    Then the lines on the front are unharmed
    And the shading is not sent to the AI
