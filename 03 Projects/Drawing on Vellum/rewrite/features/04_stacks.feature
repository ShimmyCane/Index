# Tests: smoke_overlay.js, smoke_layers.js, smoke_stacks.js, test_overlay.js, test_numbers.js
@1.7.0
Feature: Trace, stacks and live copies
  As a designer I lay sheets over each other at one scale, so that levels and options line up.

  Scenario: Lay over
    When I lay sheet B over sheet A
    Then they share one scale and origin
    And they move together until I lift B off

  Scenario: No limit to a stack
    Given ten sheets laid over sheet A
    When I lay an eleventh over it
    Then it joins the stack

  Scenario: See a number stack
    Given sheets A, A1, A1.1 and B
    When I say "show me the A stack"
    Then A, A1 and A1.1 stand above each other in order

  Scenario: Live copy
    Given a live copy of sheet A under sheet B
    When I draw on A
    Then the copy under B shows the new line

  Scenario: See through
    When I lower a sheet's opacity
    Then the sheets under it show through
