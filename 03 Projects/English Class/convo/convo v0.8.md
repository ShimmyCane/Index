# English Class: convo v0.8

Jimmy (2026-12-11), answers to v0.7 and new direction.

## Answers
1. **Source material:** pulled from online open-source books and references, not written by hand. Done for the first three sources (see below).
2. **Children's survey:** Jimmy is in the room.
3. **Intake for anyone:** start with a quick survey (for example, age). Then tailor the next items from a question bank to build the profile. The goal is an intake that works for anyone.

## Working style
- **Handwriting and digital are both used.** Handwriting shows penmanship and how a child (or adult) forms ideas on paper, so a photo of the work is kept. Short tasks are digital: tap, drag, pick a picture, type.
- **Printed worksheets** are part of the design. The learning repo already has handouts with digital versions, so a worksheet can be printed or done on screen. A photo of the printed answer goes into the record.
- **Save everything that matters to the database**, so that milestone reviews can be done before history is compacted: responses, photos, scores, and the tutor's notes on each.

## Built this round
- `content/sources.json`: three public-domain sources, each with a licence and a Gutenberg number (Pride and Prejudice, The Adventures of Sherlock Holmes, Robinson Crusoe).
- `tools/pull_sources.py`: fetches each text, refuses it if the title does not match, strips the Gutenberg header and footer, and cuts candidate paragraphs of 60 to 160 words with a rough reading-grade estimate. Output: `content/passages_candidates.json` (1,300 candidates, all `unreviewed`).
- Raw texts are kept in `content/raw/` for checking and are not committed (`.gitignore`).
- Environment: a personal environment, "English Class (open-source texts)", allows only www.gutenberg.org and en.wikisource.org.

## Known limits
- The reading-grade estimate is rough. It drifts on dialogue (the 90th percentile reads as grade 28). It must be calibrated against a named reference before any passage is chosen by level (lesson L14).
- No candidate is approved yet. Each one needs review before the applet uses it (lesson L2).
- Questions for each passage are not written yet. The tutor drafts them from a template (literal, structure, tone, inference), and a reviewer checks them.

## Proposed next (not built)
- **Quick intake.** Age first, then items chosen from the question bank by age band and skill. Each answer narrows the next item. The profile fills in as the survey goes.
- **Storage.** A private bucket for photos of handwritten work, one folder per family member, with the same row-level rules as the other tables.
- **Milestone snapshots.** A table of periodic snapshots (scores, objectives, a summary, and links to the responses) so that a review can happen before older history is compacted.
