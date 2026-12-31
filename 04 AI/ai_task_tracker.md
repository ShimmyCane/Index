# Nursery task tracker

Open work across the nursery. Project to-do lists stay in each project (`03 Projects/<Project>/todo.md`). Updated 2026-12-11. Earlier entries are in git history.

## Waiting on Jimmy

- [ ] **ShimmyPDF:** answer round 1 (`03 Projects/ShimmyPDF/convo/convo v0.1.html`: fill in, Copy answers, paste into the chat). Then 0.1 is built.
- [ ] **Drawing on Vellum (repo `ShimmyCane/Drawing-on-Vellum`, 2.1.0):** try it on the iPad, signed in: bring over one project, draw, reload, check it is still there. Then the CAD check: open a DXF in the CAD program. Then the Dropbox, Google Drive and Box ids. Open items are in the repo's `ai/brief.md`.
- [ ] **Drawing on Vellum (repo), future (asked 2026-12-23, not started):** a viewport into another project to pick a sheet, then bind it or keep it linked (X-ref). With it: detail projects with iterations (CMU parapet), a development sheet of loose details, block underlays.
- [ ] **Supabase, Architecture:** dashboard, Authentication, then Sign In / Providers, then Email. Turn off "allow new users to sign up". Save. Still open on 2026-12-25 (checked).
- [x] **Supabase, Family:** new sign-ups are off (read from the project's settings, 2026-12-25).
- [ ] **Supabase, both projects:** Authentication, then Attack protection or Password security. Turn on leaked-password protection. Save.
- [ ] **Clean-up go-ahead:** the `/clean-up-databases` report lists candidate tables and rows to remove. Nothing is dropped until Jimmy says so.

## Later projects (wanted, not started)

- [ ] **Synthesizer of our own** (asked 2026-12-24): a separate project for creating music. Starting points: `research/synthesizer/later synth project.md` in `ShimmyCane/Felix-skittle-piano`.

## Database clean-up (added 2026-12-11)

Run with `/clean-up-databases`. Report: `01 Planning/clean_up_<date>.md` once run.

- [ ] **Register tables (Architecture):** `app_table_registry` has 3 rows; about 40 tables are unregistered. Review each repo's requirements first, then insert rows. Same check for Family (`storytime_*` and `storytime_ai_key` are unregistered).
- [ ] **Architecture: sign-in and request screens:** each app still needs the "user not found" and "Register" steps (`04 AI/Supabase/access/README.md`), one app at a time.
- [ ] **Privacy (public repos):** Speech-Therapy (age and daily time), Learning-Kangaroo (grade levels), Map-Photos (campus walk), Adventure (family story content). Proposal_Drafter (private): check for client material. Keep first names only.
- [ ] **Status fixes:** What to Cook, Better Parenting, Our Family Compass, Make 3D, Speech Therapy. Change only the status line.
- [ ] **Helper function exposure (Family and Architecture):** `family_role()` is now closed to anonymous visitors. Signed-in access to the policy helpers stays because the policies use them.
- [ ] **Shimmy Specs:** token checks tested and passing on 2026-12-11; re-test after any change to its `ss_*` functions.

## Workflow conflicts (found 2026-11-25, not changed)

- Track B says errors are always visible; the preferences and `settings_gear` say errors are opt-in.
- Track A says show a visible error panel when offline; errors are opt-in elsewhere, and `settings_gear` says offline is not an error.
- Track B says design for desktop first, not mobile; `pc_website` says PC and iPhone, and Track B does not mention it.
- The `/research-topic` line in Track B has no description.

## Project items

- **Cheetah Simulator:** next items in its `todo.md`.
- **Massage Map:** link the family login to Ying and Jimmy in `mm_members` (needs the login id from Jimmy); close check of back, hand and leg dots; foot and ankle muscles and tendons; merge PR #293 once CI is green. Brief: `04 AI/Massage Map/brief.md`.
- **Critical Chinese Reader:** graduated 2026-12-28 to `ShimmyCane/Critical-Chinese-Reader` (Learning). Open for Jimmy: read the first chapter on the iPad and check the marked words; the next chapters and a PDF open are work in the repo.
- **Shimmy Specs:** see its `todo.md`; first real section template.
- **My Curiosities (the tutor):** `03 Projects/My Curiosities/planning/todo.md`; database waits for a confirmation; 18 tickets in the learning repos.
- **Graduated projects:** their to-dos live in their own repos.

## Recurring (added 2026-11-22)

- [ ] **Monthly checkup** (`/monthly-checkup`). Runs: 2026-11-23, 2026-12-11. Skill rebuilt 2026-12-25; the next run waits for Jimmy's word.
- [ ] **Nursery AI review, monthly** (`04 AI/Reviews/nursery_review_<date>.md`, a new dated file each run, never overwrite). Not scheduled: the scheduling request was denied on 2026-11-22. Run by hand on the 1st: re-read each project's schematic, brief and lessons; check the live SQL read-only; note changes; add one line to `04 ai_schematic.md`; push a branch and open a draft PR.

## Closed

- **2026-11-25:** skills and indexes brought in line; feedback loop merged into one skill; home page styles and scripts moved to `03 Projects/Index/`; `THIRD-PARTY.md` became a running record. Merged to `main` the same day.
- PRs #107 and #119: closed without merging (checked 2026-11-25).

## Decisions, 2026-12-25 (Jimmy)
- **Deleted:** Salmon Leap and Drafting. Their lessons are in `04 AI/lessons_pool.md`, and their project lessons are kept in `04 AI/Salmon Leap/lessons.md` and `04 AI/Drafting/lessons.md`. Drafting's critique idea is parked: useful, but AI will be able to critique without a framework, so no critique build for now. Drawing on Vellum and the CAD MCP plus the detail libraries cover the drafting work.
- **Next:** My Curiosities.
- **Still baking:** Shimmy Specs, Future Architect, Felix dice game.
- **Not going anywhere:** Massage Map (no action until Jimmy decides).
- **Left alone for now:** Felix skittles and Drawing on Vellum, both graduated; Drawing's nursery copy was removed 2026-12-25. Listen to Dad, its problems to be addressed later.
