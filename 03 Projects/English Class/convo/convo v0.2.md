# English Class: convo v0.2

Answers to convo v0.1 (given inline by Jimmy on 2026-12-11), recorded here. v0.1 is unchanged.

## Answers
1. **Who will use it:** my family. Linked to the Family database.
2. **MVP scope:** the MVP has everything in the schematic (Modules A to D, plus the record and the reading log).
3. **Track:** Track A, family play.
4. **Where things live:** the applets, worksheets and exercises go in the repo. The personal information and the tutor's strategy and planning go in the Family database. Generic lesson plans and research that are not learner-specific are shared and discoverable in the repo.
   - *Claude's confirmation:* yes, this makes sense. The rule to apply: if it names the learner, their writing, their scores or their plan, it is in the database. If any family could use it unchanged, it is in the repo.
5. **Storage:** Family (the same database as the other family apps).
6. **Feedback notes:** yes.
7. **Controls:** none needed now. If the tutor later becomes an engaging app, revisit case by case.
   - Also: "no need for a cancer page; just track these ongoing conversations." Claude reads this as: no separate progress or tracking page. The conversation is tracked in these convo files.

## Process notes from Jimmy
- The `start_project` skill was updated in a separate PR (lessons check step 2a). Taken from `main` (lessons library #324) and applied: the lessons-to-apply list is in `04 AI/English Class/brief.md` and copied into the schematic.

## Build in this round
- Family database: `ec_*` tables (8), migration applied after a rolled-back test. See `database.json`.
- Applet: `index.html`, with generic content in `content/lessons.json`, built to `js/content.js`.
- Home page tile added (standing exception of `/start-project`).

## Open questions for next round
1. Feedback notes box: build now with `/feedback-notes` (the notes go to the family `gen_notes` table), or after the first family test?
2. Sign-in link: which family login should be linked to the learner's `ec_members` row? (Set by hand, not in the repo.)
3. Should the tutor role (a second family login, a parent) see the learner's submissions? Currently the learner only.
