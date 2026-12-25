# Tests: smoke_insert.js, smoke_insert_together.js, smoke_detail.js, smoke_splat.js
@1.7.0
Feature: Pictures under the lines
  As a designer I trace over photos, saved details and scans.

  Scenario: Paste a picture
    When I paste a picture
    Then it is on the sheet in use, under my lines
    And location data in the photo is dropped

  Scenario: A sketch detail keeps its true size
    When I insert a detail from my library
    Then it is at true size on the sheet

  Scenario: A picture as an underlay
    Given sheet A is in use
    When I choose "Underlay"
    Then the picture is on a sheet of its own, with sheet A laid over it

  @left-in-1.7.0
  Scenario: A splat is one still picture
    When I insert a splat and choose an angle
    Then the sheet keeps a still picture
    And "Turn" opens the splat again
