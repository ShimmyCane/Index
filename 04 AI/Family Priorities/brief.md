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
