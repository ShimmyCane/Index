# Tests: smoke_prints.js, test_prints.js
@1.7.0
Feature: PDF print sets
  As an architect I put a drawing set on the table and mark it up on trace.

  Scenario: Import a set
    Given a PDF of 23 pages
    When I import it
    Then stacks of 10, 10 and 3 pages are on the table

  Scenario: Mark up a page
    Given page 3 is showing
    When I draw on it
    Then trace is laid over page 3 and takes the line
    When I flip to page 4
    Then that trace is hidden

  Scenario: Snip a detail
    When I press "Snip" and drag a box round a detail
    Then the detail is on the table on its own, as sharp as the page was kept
    And a red dashed box on the page shows where it came from

  Scenario: Pull a page
    When I press "Pull page"
    Then a copy of the page is on a sheet of its own, under my lines

  Scenario: A full table stays quick
    Given over 100 prints on the table
    When I zoom out
    Then each is drawn from the smallest of its three pictures that looks sharp

  Scenario: Set the scale of a page
    When I choose the page's scale
    Then new lengths on it read true
    And lines already traced stay where they are on the page
