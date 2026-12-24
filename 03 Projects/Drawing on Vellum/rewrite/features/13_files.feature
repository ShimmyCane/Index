# Tests: smoke_files.js. Option 11. Each service needs an id registered by the owner before it works.
@2.1.0 @option-11
Feature: PDFs from where they are kept

  Scenario Outline: Pull a PDF
    When I press "From <service>" and choose a PDF there
    Then its pages arrive as a print set

    Examples:
      | service      |
      | Dropbox      |
      | Google Drive |
      | Box          |

  Scenario: Not set up yet
    Given a service with no id
    When I press its button
    Then I am told what to register, and that the file picker also reaches it
