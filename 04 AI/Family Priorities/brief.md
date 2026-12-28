# Family Priorities: AI brief

**Started:** 2026-12-21. **Status:** idea. Convo v0.1 written; waiting for answers.

## What the Family database already has (read-only check, 2026-12-21)
- `family_members` (names, roles, colours; 4 rows) is owned by the habits app. Reuse it for "who are you" and "who else". Do not copy it.
- `family_user_roles` has one `owner` row. There is one shared family login for the family apps.
- `wtc_shopping` (What to Cook) already holds a shopping list: name, quantity, unit, source, ticked.
- Registry is `app_table_registry`, prefix tables with the app slug (planned prefix: `fp_`).
- Family Habits (repo `ShimmyCane/Family-Habits`) is plain HTML/JS plus supabase-js, email and password sign-in, `family_members` roster with avatar and colour.

## Lessons to apply (candidates, confirmed after the convo)
- W1 Clarify before building: this convo is that step.
- W7 Set the track first: question 1.
- W12 Keep the seed small: first build is the two-column glance, swipe hand-off and a task detail. Calendar, shopping and gifts come later.
- W21 Versioned convo files: answers go in `convo v0.2.md`; v0.1 stays unchanged.
- S3, S4 RLS in the same step as each table, and revoke anon.
- S11, S14 Prefixed tables, registered in `app_table_registry` in the same migration.
- F11 Reuse the Family Habits look.
- Privacy: this repo is public. No real task content, no health details, no private data in convo files or samples.

## Build 0.1.0 (2026-12-21)
- Built with four parallel agents against a written contract in `schematic.md` (SQL; data layer; shell, gestures; detail, shopping). The contract held; no file needed edits across agents.
- Bug found only by a real touch test: `lostpointercapture` from a child bubbles to the card and cancels a swipe on touch (mouse never shows it). Fixed in `js/gestures.js`.
- Database applied 2026-12-21 after the rolled-back test passed on the live project (the earlier attempt's confirmation went unanswered; the retry worked).
- Known surprise: dragging a pending or due-soon task appears to snap back, because the ordering rule floats those above the rest.
- Unverified: real phone, live sign-in, live database, polling.

## Build 0.1.7 (2026-12-25)
- Added the Calendar tab (month grid, Mine or All family, Events or Due dates or All items) and the notes-for-improvement box in ⚙️.
- Notes use the shared `gen_notes` table with project `Family Priorities` (same shape as English Class). No migration.
- Read the request as: "my events / due dates / items" = the What filter; "all family's" = the Whose filter. Stated in the schematic so Jimmy can redirect.
- Checked headless at 375 px (demo data, a test event, a saved note): no page errors, no horizontal overflow. Not checked: a real phone, a live write to `gen_notes`.
