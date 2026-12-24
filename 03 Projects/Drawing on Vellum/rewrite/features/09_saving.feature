# Tests: smoke_projects.js, smoke_v012.js, smoke_v170.js, smoke_together.js, test_projects.js
Feature: Saving
  As a user I never think about saving, and never lose a drawing.

  @1.7.0
  Scenario: The device first
    When I change a drawing
    Then it is kept on this device within a second
    And in the database about three seconds after I pause, never later than a minute

  @1.7.0
  Scenario Outline: The light tells the truth
    Given <state>
    Then the light says "<light>"

    Examples:
      | state                                   | light          |
      | signed in and saved                     | Saved          |
      | signed out, offline or a failed save    | On this device |
      | the device cannot keep a copy           | Not saved      |

  @1.7.0
  Scenario: Two devices change one sheet
    Given the same sheet was drawn on two devices
    When both are saved
    Then every line from both is kept

  @1.7.0
  Scenario: An empty device does not erase the database
    Given a new device with an empty board
    When I sign in
    Then my projects come down, and nothing in the database is cleared

  @2.1.0
  Scenario: Another device deletes what I am drawing on
    Given a sheet or a project is deleted on one device
    And I drew on it on another device that had not heard yet
    When both are saved
    Then my new lines are not lost
    And the sheet is back, or the project is kept as "Recovered"

  @2.1.0
  Scenario: The page closes in the middle of something
    Given I am recording, typing, or have just made a large change
    When the page closes
    Then what I did is there when I open it again
    And a recording lacks at most its last seconds

  @2.1.0 @option-3
  Scenario: Bring my work over from 1.7.0
    Given projects saved in 1.7.0
    When I press "Bring over my projects"
    Then each one is here with its sheets, lines, words, pictures and versions
    And doing it again adds nothing twice
    And 1.7.0 still has them as they were

  @2.1.0 @option-3
  Scenario: Two devices draw on one sheet
    When a line is added on the iPad and another on the PC
    Then both lines are on both

  @2.1.0 @option-3
  Scenario: Keep a project as a file
    When I press "Save a copy"
    Then one file holds the project: sheets, model, pictures and recordings
    And opening it on another device gives the same project, as a copy
