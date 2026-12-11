# Lessons library

How the lessons are stored, read and kept up to date. Start with the lessons book (`04 AI/lessons_volume.html`), which is the page you read. This folder holds the working layers under it.

## The layers

| Layer | File | Read it when |
|---|---|---|
| 1. Book | `04 AI/lessons_volume.html` | You want to read, filter, keep, park or question lessons |
| 2. Bibliography | `bibliography.md` | You want to know which graduated repos feed the book, and when they last changed |
| 3. Advanced volumes | `vol-1-games-and-simulation.md`, `vol-2-3d-and-models.md`, `vol-3-story-and-voice.md`, `vol-4-process-testing-and-hosting.md` | A new project needs detail beyond the book's one-line rules |
| 4. Index | `04 AI/lessons_index/index.md` (generated) | `/start-project` reads this first, to pick the chapters for a new project |
| 5. Details | `04 AI/lessons_index/details.md` (generated) | Grep by id for the full text of a lesson |

Layers 4 and 5 are generated from the book by `node "04 AI/lessons_index/build.js"`. Edit the book, not the generated files.

## What a rule looks like

Each rule in a volume has four parts, in this order:

1. **The rule**, in one line, in the imperative.
2. **Why**, in one line, with the number or the failure that taught it.
3. **Example or graphic**, when the rule is about layout, order, flow or a number. A snippet, a small table, or a simple diagram. Keep it small.
4. **Source**, as `repo:file#number`, so it can be checked.

Rules marked *(unverified)* were not tested in a browser or on a device.

## Capture rule for new lessons (creative and technical)

Every new lesson, from any project, needs:

- **An example**: one concrete case, with the real numbers or the real words used. "A 390 px phone scrolled sideways because a select was 478 px wide" is an example. "Watch the widths" is not.
- **A simple graphic** when the lesson is about a sequence, a layout, a flow, a choice, or a number over time. A small SVG, an ASCII flow, or a table is enough. The book has a graphic slot for each lesson that uses one.
- **A "how to read this" line** when the graphic has more than one part.

A lesson without an example is still kept, but it is marked *no example yet* in the report, so it can be filled in later.

## Monthly checkup (what it does here)

The checkup, in `04 AI/Skills/monthly_checkup.md` step 10, works through these in order:

1. Read `bibliography.md`. For each repo that is Developing or Quiet, look for lesson entries added since the last checkup.
2. Add new entries to the matching volume, with the rule, why, example and source.
3. Streamline: if two volumes or two repos state the same rule, merge them into one rule with both sources. Keep the older wording only where it adds a detail.
4. Update the book: add the new Current lessons to the matching chapter, and add the Bibliography chapter counts. Mark a lesson Superseded only when the volume shows what replaced it.
5. Run `node "04 AI/lessons_index/build.js"` to regenerate the index files.
6. In the report, list: new entries per volume, merges made, lessons without an example, and any proposed status changes waiting for Jimmy's approval.

## Working rules

- Do not change a graduated repo to add a lesson. Note the gap in the report.
- Do not copy names, schools, places or family details into a volume. Use role keys or "the family".
- Keep test scripts and scratch files out of this folder.
