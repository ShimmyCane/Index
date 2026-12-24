# Tests: smoke_cad.js, test_cad.js
Feature: Drafting tools
  As an architect I draft details with exact lines, words, dimensions and materials.

  @1.7.0
  Scenario: Select by dragging a box
    When I drag left to right
    Then only lines wholly inside are selected
    When I drag right to left
    Then every line it touches is selected

  @1.7.0
  Scenario: Change only what is selected
    Given two lines are selected
    When I pick green
    Then those two lines are green
    And my pen keeps its own colour

  @1.7.0
  Scenario: A dimension reads its own ends
    When I draw a dimension between two line ends
    Then it snaps to them and shows the length between them

  @1.7.0
  Scenario: Fill an area with a material
    When I tap inside closed lines with "Hatch"
    Then the area is filled with the material I chose

  @2.1.0 @option-9
  Scenario Outline: Draw a shape
    When I choose "<shape>" and mark its points
    Then it is one object that I can select, move and resize

    Examples:
      | shape     |
      | rectangle |
      | circle    |
      | arc       |
      | polyline  |

  @2.1.0 @option-9
  Scenario: Type an exact size
    Given I am drawing a rectangle
    When I type 4' x 8'
    Then it is 48 by 96 inches

  @2.1.0 @option-9
  Scenario: Snap
    Given snap is on
    When my point comes near an end, a middle, a crossing or a right angle
    Then it jumps there and shows which one it found

  @2.1.0 @option-9
  Scenario: Text over several lines
    When I add a note
    Then I can type more than one line, in upper or lower case, at a size I choose
    And its leader can bend, and moves with the words

  @2.1.0 @option-9
  Scenario: Control a hatch
    Given a filled area
    When I change its angle, spacing or line weight
    Then the area redraws
    And masonry in section, loose fill and grout are on the list

  @2.1.0 @option-9
  Scenario: Hand it to a CAD program
    When I save a sheet as DXF
    Then lines, circles, arcs and words are real objects in inches
    And they are on named layers with their line weights
