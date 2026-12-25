# Tests: smoke_lens.js, test_cad.js
Feature: A detail inside its bubble
  As an architect I zoom into a call-out and find the detail there.

  @1.7.0
  Scenario: Link a detail
    Given a section with a bubble drawn on it
    When I tap in the bubble with "Lens" and choose a detail sheet
    Then the detail shows in the bubble when I zoom in

  @1.7.0
  Scenario: A new detail from a bubble
    Given a bubble on section F1
    When I choose "＋ New detail sheet"
    Then sheet F1.1 is made, its paper is the bubble, and the section is faint underneath

  @1.7.0
  Scenario: Hidden lines are safe
    Given a lens is open over lines of the section
    When I erase there
    Then the lines under the lens are unharmed

  @2.1.0 @option-16
  Scenario: Draw in an open lens
    Given a lens is open
    When I draw inside it
    Then the line is on the detail sheet
    And a message names that sheet
