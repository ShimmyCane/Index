# Science Pool

Track: A (family play), as printable worksheets.

Purpose: Turn a "why does that happen?" question from the kitchen or garden into a scaffolded science worksheet.

Status: MVP

## Where it is
`index.html` here is the project page; the home page Nursery list links to it.

## Each topic
`<topic>/src/worksheet.html` is the source. The build makes `<topic>_worksheet.html` (colour, fonts inside, for iPad) and `<topic>_worksheet.pdf`. `answers.html` is the grown-up key, with sources and how sure each claim is.

## Requirements
- At most 5 Letter sheets, two-sided (10 pages).
- Colour on screen, fully readable printed in black and white: patterns and words, never colour alone.
- Plenty of diagrams. Young reader, with concepts that stretch to grade 3 to 4.
- Each new word is introduced once, with how to say it, before it is used.
- Ask for a guess first; end by looking back at it.
- One experiment with a fair test. Adult does knives and heat.

## Topics
| Topic | Question | Pages |
|---|---|---|
| `garlic/` | Why does garlic in vinegar turn blue-green? | worksheet 10, plan 4, experiment sheets 16 |

## Unit method (from 2026-12-30)
Plan before pages: concept targets, one hands-on experiment per target, then the order that links them (`<topic>/src/plan.html`, built with `build.js <topic> plan`). Each station runs guess, do, see, say it their way, then the science word. Feedback on the first worksheet: diagrams liked, content still too abstract. The worksheet is rebuilt as a lab notebook after the plan is agreed.

## Ideas for next
Why onions make us cry; why a cut apple browns; red cabbage in vinegar.
