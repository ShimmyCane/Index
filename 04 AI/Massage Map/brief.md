# Massage Map: brief

**Updated:** 2026-11-28 (consolidated). **Source of truth:** `03 Projects/Massage Map/` (code, `schematic.md`, `database.json`, `supabase/`, `tests/`).

## Current state (verified 2026-11-28)

- Build: a dot map on Gray's Anatomy 1918 plates (public domain). Plates: sole, top, side, ankle/leg, head (traced), back, hand (picture plates with pixel positions).
- Dots: every drawn spot has a dot. Names come from the database (`mm_parts`, 84 rows), never from code. Tap a dot for its name, reference, Gray's plate and video links, a choice (dislike, like, favourite), notes, and a nudge and size control.
- One family sign-in (`mm2.session` in sessionStorage). A top toggle picks the active person (Ying or Jimmy). Every save is for the active person and is refused unless the login is linked to them.
- Positions: three sources in priority order: the family table `mm_adjust` (for the active person), this device (`mm2.adjust`), then the reviewed file `data/positions.json` (built into `js/positions.js` by `make_positions.py`). Export and import as JSON in ⚙️.
- Techniques tab reads `mm_techniques` (16 rows).

## Architecture and data boundaries

- Static HTML, CSS and vanilla JS. No build step. Scripts load in this order: `geometry`, `config`, `store`, traced outlines, `refs`, `validate`, `positions`, `family`, `dots`.
- Publishable key only in the browser (`js/config.js`). No email or password in the repo; they are typed into the form and sent once.
- Database (Family project, `twvqvutrcobedvuhnzxq`): `mm_parts`, `mm_techniques`, `mm_members`, `mm_choices`, `mm_feedback`, `mm_adjust`, plus `mm_member_person()`, `mm_is_member(p)` and `mm_is_family()`. Live check on 2026-11-28: all five tables have RLS on; anon has no select on `mm_adjust`; the foreign keys and ranges from migration 005 are present.
- Writes: `mm_choices`, `mm_adjust`, `mm_feedback` are written only for a person the signed-in login is linked to (`mm_members`). Reads are for the family only, except `mm_parts` and `mm_techniques`, which anon can read.

## Validation evidence

- Checks at five places (see `02 Refs/Workflow/data checks workflow.md`): browser read (`js/validate.js`), import (⚙️), build (`make_positions.py`), database (migration 005), tests.
- Tests, all run in CI (`.github/workflows/massage-map-check.yml`): `node tests/validate.js` (poisoned input, including a JSON `__proto__` key), `node tests/store.js` (storage, including a blocked store), `node tests/family_requests.js` (fake network: conflict keys, headers, linked-only writes, reset deletes one person's row), `node tests/smoke.js` (headless, 390, 768 and 1280 px, zero JavaScript errors, no horizontal scroll).
- Family SQL rehearsal (Postgres 16 in CI): migrations 001 to 006 run in order, each test, migration, verify and re-run. Migration 006 failed on its second run (not re-runnable); fixed on 2026-11-28 and re-run on the live project without error.
- Live: migrations 001 (family tables), 002 (names), 003 (techniques), 004 (`mm_adjust`), 005 (checks), 006 (single login) applied. Each was tested first in a rolled-back transaction.
- Not in the repo: the ad hoc position test used during development (scratchpad). Add it to `tests/` if it is needed again.

## Known limitations

- Positions are approximate, checked by eye on the rendered plates. Back, hand and leg dots have not had a close check.
- Foot and ankle muscles and tendons are not added yet (step 3 of the spot plan). The foot plates have points only.
- `mm_members` has no rows. Nothing reaches the family database until the family login is linked to Ying and Jimmy. Until then saves stay on the device.
- Realistic figures (male and female, Asian body reference) are not built. The drawings are plates, not figures.
- Children's figures: toggle exists, nothing shows.
- Sources and videos for the EN techniques are not linked.
- WHO check of acupoint positions: not done. Names and positions come from secondary sources.

## Superseded (historical)

- 2026-11-25 "Not built: family sign-in and tables; ratings stay on the device": superseded. Sign-in, tables and sync are built (see Current state).
- 2026-11-25 "Foot first; body map of a flat figure": superseded by the plate-based dot map (2026-11-28, `schematic.md` "Redesign: dot map").
- Per-person sign-in: superseded by one family sign-in with an active-person toggle (`schematic.md`, "One family sign-in").

## Next steps

1. Link the family login to Ying and Jimmy in `mm_members` (needs the login's user id from Authentication, from Jimmy in chat). Then test a real save.
2. Close check of each back, hand and leg dot against its plate; adjust with the new ⚙️ controls and export the result to `data/positions.json` by pull request.
3. Foot and ankle muscles and tendons on the foot plates (the rest of the spot plan), each with a name in `mm_parts` and a position.
4. Merge PR #293 once CI on the head is green (Jimmy asked for the merge). **Done:** PR #293 was already merged when checked on 2026-11-29; this step is closed.

## Round 3: notes review (2026-11-29)

- Notes were read from the ⚙️ panel on the device (screenshots). `gen_notes` and `mm_feedback` in the family database are empty, because the family login is not linked to `mm_members` yet.
- Six notes read (five from Jimmy, one from Ying). None built. Nothing marked done (no build this round).
- Open for Jimmy: convo `03 Projects/Massage Map/convo/convo v0.3.md`, questions 1 to 7. Items tracked in `03 Projects/Massage Map/todo.md`.
- Ying's add-a-point request must store XY locations in the database and stay readable by a future AI review (ties to Jimmy's review-skill request).
