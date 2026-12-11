# English Class: convo v0.4

Requirement from Jimmy (2026-12-11), recorded as given.

## Notes must say who and where
- When a note is created, log the learner's profile (the family member the record is about), and the lesson or place in the applet (panel, week, question id). Then the notes can be reviewed in the database and it is clear who is learning and which tutor needs to act on the note.
- Some notes are about the framework and apply broadly across all learners. These must be marked as framework notes, not tied to one person.

## What was built (build 2026-12-11-4)
- Each note stores: the learner (family member id and name, when the scope is one learner), the author (the family member linked to the login that wrote it), the panel and lesson reference (for example `P1-Q2`, `S1-W3`), the position label, the scope, the build, and the time.
- Scope choice in ⚙️: **This learner** (uses the person chosen in the picker) or **Whole framework** (applies to every learner).
- The "Where" line in ⚙️ follows the field you are in, so a note always points at the lesson it came from.
- Family table `gen_notes` (existing): `project` = English Class; `sub_project` = `learner` or `framework`; `identifiers` holds learner_id, learner_name, author_id, author_name, panel, lesson_ref, scope and build; `item` holds the position label.

## Limits
- A learner-scoped note needs a chosen family member, which needs the family sign-in. Without sign-in, a note can only be a framework note.
- The "tutor" is taken as the family member linked to the login that wrote the note. No tutor role exists in the data yet; if a separate tutor record is needed, it is a new decision.
