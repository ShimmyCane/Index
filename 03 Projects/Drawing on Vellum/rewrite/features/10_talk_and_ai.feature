# Tests: smoke.js, smoke_more.js, test_core.js
@1.7.0
Feature: Talking and working with the AI
  As a designer I draw and talk, and the AI proposes.

  Scenario: Words are tied to lines
    When I talk while I draw
    Then each sentence is kept with the lines drawn within 5 seconds of it

  Scenario: Work by copy and paste
    When I press "Copy for AI"
    Then every sheet with something on it is described, with sizes in inches
    When I paste the reply
    Then its parts show as proposals

  Scenario: A bad reply is refused
    When I paste a reply with an impossible size
    Then nothing is added, and I am told why

  Scenario: Work through the database
    Given I am signed in and pressed "Send to the database"
    When proposals are ready and I press "Refresh"
    Then they show on the table

  Scenario: What is not sent
    Then shading, wear, tests, prints and their trace are not in the package
