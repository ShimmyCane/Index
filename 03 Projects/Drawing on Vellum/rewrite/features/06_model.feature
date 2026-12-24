# Tests: test_core.js, test_cut.js, test_walls.js, smoke_cut.js, smoke_versions.js, smoke_v012.js
Feature: One model behind every view
  As a designer I see one model in plans, elevations, sections and 3-D.

  @1.7.0
  Scenario: Nothing enters the model by itself
    Given the AI has proposed parts
    Then they are marked as proposals until I accept them
    And I can refine one, or keep my lines as a sketch

  @1.7.0
  Scenario: Accept changes every view
    When I accept a part
    Then the plan, the elevations and the 3-D view all show it
    And a new version is in the list

  @1.7.0
  Scenario: Pin a version
    Given a 3-D view pinned to version 2
    When version 3 is accepted
    Then that view still shows version 2

  @1.7.0
  Scenario: Plan cut
    Given a plan of the model
    When I set the cut to 4' above ground
    Then nothing above 4' shows
    And what is cut through is dark with a heavy line

  @1.7.0
  Scenario: Section and view depth
    Given a section with a view depth of 10'
    Then parts more than 10' past the cut are not drawn

  @1.7.0
  Scenario: Save the model as a file
    When I export a 3-D view
    Then I can choose DXF, GLB or JSON

  @2.1.0 @option-10
  Scenario: Place a section on the plan
    Given a plan
    When I draw a cut line across it and point which way to look
    Then a section sheet is made there
    And moving the line changes the section

  @2.1.0 @option-10
  Scenario: A window into another project
    When I choose a sheet of another project as a link
    Then this sheet shows it as it is now, and says where it is from
    When I press "Bind"
    Then it becomes a copy here, and no longer changes with the other
