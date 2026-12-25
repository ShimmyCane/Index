# Tests: smoke_help.js, smoke_keys.js, smoke_table.js, smoke_anim*.js, smoke_tracks.js, smoke_tests.js, test_water.js
@1.7.0
Feature: Help, shortcuts, tests and animation

  Scenario: Tutorial mode
    Given tutorial mode is on
    When I tap an ⓘ
    Then that button is explained and is not pressed

  Scenario: Change a shortcut
    When I tap a command and press a key
    Then that key runs it, and no other command has the key
    And I can save my keys for a new device

  @left-in-1.7.0
  Scenario: Rain test
    When I start the rain test on a drawing
    Then drops run, drip and pool on what I drew
    And the drawing itself is unchanged

  @left-in-1.7.0
  Scenario: Sag test
    Given a material with a trusted stiffness
    When I start the sag test
    Then I see a low and a high answer
    Given a material without one
    Then it is listed, and cannot be chosen

  @left-in-1.7.0
  Scenario: Animate the model
    When I press 🎬 on a 3-D view
    Then skates skate, birds feed or pedals turn, by what the model is
    And up to three play at once while I keep drawing
