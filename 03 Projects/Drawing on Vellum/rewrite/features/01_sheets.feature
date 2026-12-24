# Tests: smoke.js, smoke_board.js, smoke_projects.js, smoke_delete.js, smoke_versions.js
@1.7.0
Feature: Sheets on the table
  As a designer I keep numbered sheets on one large table, so that we can talk about each by its number.

  Scenario: A new sheet takes the next number
    Given a project with sheets A and B
    When I press "＋ Sheet"
    Then sheet C is on the table and is the sheet in use

  Scenario Outline: I say what a sheet is
    Given a sheet that is not defined yet
    When I say or type "<words>"
    Then the sheet is a <kind>

    Examples:
      | words                | kind            |
      | this is a plan       | plan            |
      | this is an elevation | front elevation |

  Scenario: A sentence about a plan does not define one
    Given a sheet that is not defined yet
    When I type "the plan is to add a perch"
    Then the sheet is still not defined

  Scenario: Fold a sheet
    When I press ▾ on a sheet
    Then only its name shows
    And its drawing is not painted

  Scenario: Fit
    When I press "Fit"
    Then every sheet shows
    When I press "Fit" again
    Then the whole table shows

  Scenario: Archive and bring back
    When I archive a sheet
    Then it leaves the table
    And I can restore it with its drawing

  Scenario: Delete asks first
    When I delete a sheet
    Then I am asked, and can choose not to be asked again for 1 minute
    And after yes, its lines, words, pictures and recordings are cleared

  Scenario: Full screen
    When I maximize a sheet
    Then it and what is laid over it fill the window
    And "Close" returns to the same view of the table

  @2.1.0 @option-10
  Scenario: Find a sheet
    Given a project with 50 sheets
    When I press "Find" and type part of a number or a name
    Then the matching sheets are listed, folded ones too
    And tapping one shows it on the table
