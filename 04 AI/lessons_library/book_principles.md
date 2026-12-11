# Our principles

The build turns this file into Chapter 3 of the lessons book. Edit here, then run `node "04 AI/lessons_library/build.js"`.

Each principle is one opinion we hold, drawn from several projects. The lessons under "Lessons behind it" are the evidence. Read the principles to make a project; open the lessons when you want the detail or the story behind one.

## Decide the track before anything else

Family play and studio design need different density, words, palettes and database owners. Choose the track at the start, because changing it later means rebuilding the screens.

**Lessons behind it:** W7, P19, F12

## Find out what the person does on the screen

"It looks like the other one" usually means it does nothing new. Ask what the person will do on the page, not only what they will see. A viewer and an authoring page are different tools.

**Lessons behind it:** W8, W9, L8

## Ask one clear round of questions, and answer on a page

Numbered questions in a convo file, answered in one or two rounds, got most projects to a first version in one pass. Where choices are needed, give a page with a recommended option, an "Other, in my own words" choice, and saved answers. Ask first what should never happen in the tool.

**Lessons behind it:** W1, L8, W3

## Name the target look before building

When someone asks for realism, they usually mean physical, not cartoon. Pastel stays for children's games. Ask for the target in a short round of questions, because the target is the fix, not more detail.

**Lessons behind it:** D1, D2, G14

## Build the smallest playable core, then the whole first version asked for

Start with the rules that make the thing work. Then deliver everything the first version was asked to do, graphics included. Do not hand over a slice and call it the full game. Keep the seed small: do not grow a small project into a second product.

**Lessons behind it:** G7, W12, G15

## Keep the rules apart from the screen

Rules that do not depend on the page can be run by a bot, so balance problems show in minutes, not after a day of play. Test a balance change with a bot before tuning by feel.

**Lessons behind it:** G1, G6, A1, T3

## Make failures visible, but never on a child's screen by default

Errors go in an opt-in panel behind the ⚙️ gear, at the bottom of the page. A page that cannot reach its database says "this device only", not an error on every load. Log every error the code swallows, so nothing hides.

**Lessons behind it:** P1, P2, H3, G5

## Verify on the real thing, and say what was not tested

A headless browser finds layout and rule faults; a unit test misses what the browser shows. Check the live address after a merge, and check the phone width. Every report says what was not tested: the real device, real sound, real sign-in, print.

**Lessons behind it:** W2, T5, T7, A11, H7

## Merge small, and check that "merged" means on main

Small reviewed changes merge the same day. Larger drafts stay drafts until they are ready. Before saying a change has landed, compare it with the main branch, because a pull request can be marked merged while its work is not on main. Put the build number on every script, so a device cannot keep an old file.

**Lessons behind it:** W4, W5, A14, A17, A10

## Keep old versions reproducible

A new version adds a block of code; it does not edit the old ones. Check that the old outputs did not change before and after each change. Say in the report what changed and what did not.

**Lessons behind it:** D18, A7, W11

## Read the live thing before trusting the repo

Repo files drift from the database and from the deployed site. Read the live schema, the live policies and the registry before a fix. A check that passes on a copy can still fail on the real thing.

**Lessons behind it:** S1, S2, S7, S12, A22

## Keep private things out of public places, and credit those before you

Everything in a public repo is public, and so is this book. Lessons carry the general rule, never the people or the family. When a project uses a rule from here, credit its source in its references, as set out in the bibliography.

**Lessons behind it:** S5, L17, W13

## Open tensions

These are places where our practice pulls two ways. Name the tension when you hit one, and decide it with the person who owns the project.

- **Fast or careful.** Quick merges help the reviewer see progress; full checks catch the faults that a quick look misses. Small changes can be quick; anything touching live data is slow.
- **Full first version or small core.** A full version is what the person asked for, but it is easy to build the wrong full version. Build the core, check it with the person, then finish.
- **One project's rule or the next project's.** A rule from one project may not hold for another. Treat a lesson as a reason to check, not a law.
