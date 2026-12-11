# Lessons book and library: changelog

One entry per run of the monthly checkup, newest first. Also add an entry when the book or the library changes outside a checkup. Each entry says what was added, merged, changed or proposed, and the commit or PR where it landed.

Format:

```
## YYYY-MM-DD: <how it was run: monthly checkup, or a change>
- Added: ...
- Merged: ...
- Changed: ...
- Proposed (waiting for Jimmy): ...
- Lessons in the book: N (Current x, Superseded y, Archived z)
- Commit or PR: ...
```

---

## 2026-12-11: library and book build (change, not a checkup)

- Added: bibliography of graduated repos (`bibliography.md`), with 11 repos that have lesson notes, and their last commit dates.
- Added: four advanced volumes (`vol-1` to `vol-4`), about 190 rules, each with a source.
- Added: the library README, with the layers, the rule format and the monthly steps.
- Added: Chapter 1 "Start here" and Chapter 2 "Bibliography" in the book.
- Added: 25 streamlined rules (A1 to A25) in the book, with examples and five graphics.
- Added: review panel in the book. Keep, Park and Question marks with notes, copied back into the chat.
- Added: start-project lessons step (2a), reading the lessons index before a new project is set up.
- Added: smoke-test step 11, which checks each lesson a project chose to apply.
- Changed: graphic rule. Graphics only where a lesson is about a sequence, flow, layout, choice or number. Not every lesson needs one.
- Fixed while testing the book: a missing comma that hid lessons, and a filter handler that caught the copy button.
- Proposed (waiting for Jimmy): which of the Superseded and Archived calls are right; whether the creative-lessons hook goes into `ai_consolidate`; whether the book stays Markdown and tags, or moves to a searchable file.
- Lessons in the book: 182 (Current 176, Superseded 4, Archived 2). The advanced volumes hold about 190 rules.
- Commit or PR: `claude/epic-cori-ogcu9j`, PR #324 (draft).
