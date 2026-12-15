# Choose your adventure: Future Architect

Four stories, one per stage (S0 now, S1 tool, S2 sector, S3 execution). A reader arrives as the role picked on the page and makes choices that move four measures: trust, safety and fairness (0 to 5), and time spent in weeks.

## Files

- `paths.js`: every page, as data. Loaded by `index.html`.
- `check.js`: the checker. Run it after every change.
  `node "03 Projects/Future Architect/adventure/check.js"` (exit 1 on any FAIL)

## Page format

Each page has an `id`, a `kind`, a `title`, a `text`, and `choices`. A choice has a `label`, a `to`, optionally `needs` (stats it takes) and `fx` (stat changes).

- `start`: where a stage begins.
- `page`: a page with two or more choices.
- `knot`: a shared page where roads meet again. Every knot needs an open choice for every reader who reaches it.
- `end:life`, `end:early`, `end:trap`, `end:small`: endings. They have no choices. Each has a `lesson` line.

Gated choices (`needs`) show greyed out, with what they need. Stats are clamped to 0 to 5.

## Method

Taken from Felix Gear Wars Book 4 (`tools/cyoa/LESSONS.md` in that repo, read 2026-12-02). Applied here:

- Every page has at least two choices, and every ending has none.
- The checker walks every reachable (page, stats) state, not only every page, so a reader who has closed a door is still checked.
- It fails on: a missing target, a dead end, an unreachable page, a choice no reader can take, and a knot with no way on.
- It warns on: fewer than three reachable endings per stage, or endings of only one kind.
- Endings of several kinds, and no ending everyone can reach.

Numbers in ids are never reused. Add new pages at the end of a stage.

## The book

`book.html` is the same four stories as a numbered book: 45 pages, a stat sheet to write on, a start page for each stage, and every choice with its turn-to-page number and what it needs or changes. It is generated, so it can't drift from `paths.js`:

  node "03 Projects/Future Architect/adventure/check.js"        # first
  node "03 Projects/Future Architect/adventure/build_book.js"   # then

Page numbers follow the order in `paths.js`: each stage's start page first, then the rest. Add new pages at the end of a stage so existing numbers stay put.
