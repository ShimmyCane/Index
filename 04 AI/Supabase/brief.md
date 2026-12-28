# Supabase — AI Brief

## Access plan (2026-11-23)
- Architecture: sign-up to be closed in the dashboard. `access_requests` table and `request_access()` written; test passed 4 of 4 (rolled back). Not pasted yet.
- Family: `family_user_roles` (owner, parent, kid, guest), and withdrawal approval limited to owner or parent. Written. The live test timed out (a server question was not answered). Not pasted.
- Both: leaked-password protection to be turned on in the dashboard. See `04 AI/Supabase/access/README.md`.


**Updated:** 2026-10-26
**What it is:** the nursery's convention for Supabase projects, plus a small registry that makes "which app uses which table?" answerable from inside the database.
**Skill:** `04 AI/Skills/supabase_setup.md` (run as `/supabase-setup`).
**Template:** `supabase_registry_template.sql` (this folder).
**Lessons:** `lessons.md` (this folder).

## Why

Several small apps may share one Supabase project. Their tables then sit side by side in `public`, and one app can quietly depend on another's table. Without an index, you cannot tell what a change will break or who a table belongs to.

## Conventions

| Object | Purpose |
|--------|---------|
| `public.app_table_registry` | One row per (app, database object). Columns: `app` (short slug), `object_name`, `object_type` (`table`, `view`, `function`), `access` (`owner` defines and writes it, `reads` only reads another app's object), `description`, `repo`. Unique on (app, object_name). |
| `public.app_table_unregistered` | View listing every table or view in `public` that is not in the registry. It should be empty. |

Both are readable and writable by signed-in users only. Anon has no access.

Rules:
1. Prefix tables with the app slug unless the table is deliberately shared. A shared table has exactly one `owner` row and `reads` rows for the other apps.
2. Register objects in the same migration that creates them.
3. Check `app_table_unregistered` at the end of every schema change.
4. Before changing or dropping a table, check who depends on it in `app_table_registry`.
5. Keep the SQL in the app's repo (`supabase/` folder). The database is the index; the repo is the history.
6. For a new Supabase project, run the template once, then seed the first app.
7. Manual runs are accepted as a fallback (see below). When the Supabase tools are unavailable, write the migration and its rollback test to the app's `supabase/` folder and hand Jimmy the paths, in the order test, migration, check. Mark the table "not verified" until he pastes back the results. Migrations stay re-runnable.

## Current state

- Adventure is the first nursery app with a database. It uses the existing **Family** project (shared with the family apps, one family login), tables `adv_*` (roles, entries, chapters, turns, runs, places, notes, history), registered as app `adventure` in the same migration. SQL in `03 Projects/Adventure/supabase/`. Not yet applied as of 2026-10-27.
- Felix Maze: `fmz_flags` is **live** in the Family project (applied 2026-10-28 as migration `felix_maze_flags`, tested first in a rolled-back transaction, RLS on, registered under app `felix-maze`; SQL in `03 Projects/Felix Maze/supabase/002_flags.sql`). `fmz_mazes`, `fmz_doodles`, `fmz_characters` are written in `001_felix_maze.sql` and not applied.
- Learning to Draw (`ltd_reviews`) and Learning Kangaroo (`lkg_reviews`), sub-projects in the Felix-Maze repo: SQL written in `learning-to-draw/supabase/001_reviews.sql` and `learning-kangaroo/supabase/001_reviews.sql` with rolled-back tests beside them. **Not applied** (2026-11-09: the tool asked for a confirmation that wasn't answered). Apps `learning-to-draw`, `learning-kangaroo`; registry rows are in the SQL.
- Paper Airplanes (`pa_flights`), sub-project in Felix-Maze: SQL in `paper-airplanes/supabase/001_flights.sql` with a rolled-back test. Jimmy pastes it by hand. App `paper-airplanes`; registry row in the SQL.
- Make 3D scene log (Architecture project, 2026-11-02): `m3d_scene_log` is **live** (migration `m3d_scene_log`; RLS on, anon revoked, owner-only policy, registered in `table_index`; SQL in `03 Projects/Make 3D/supabase/002_m3d_scene_log.sql`). One row per scene version (`model_id`), with history (source), world, replayed model, label and note. It is the log of record; the project's JSON is build output. Load with `node tools/push_scene_log.js` using the owner's session token (see the script header). Table was empty when created; the first load is the owner's step.
- Adventure (`adv_*`, Family): 12 objects registered under app `adventure`, repo `ShimmyCane/Index`; descriptions start "Adventure (03 Projects/Adventure):" so a nursery app's rows name its folder (2026-11-10, `03 Projects/Adventure/supabase/006_registry.sql`, applied). Storage buckets have no registry type; name them on the owning table's row.
- Registry repos fixed 2026-11-10: `athena`, `bar-glide`, `what-to-cook`, `expansion-wars`, `felix-maze` and `fishes` rows now name their own repos (they said `ShimmyCane/Index` after graduating). Only nursery apps (`adventure`, `chinese-strokes`) still say Index. `/graduate-project` step 6 keeps this right.
- Architecture project registry: this project uses `public.table_index` (table_name, project, purpose), not `app_table_registry`. Check the live project before using the template.
- Unregistered as of 2026-11-02: `sketch_versions` (Quick Detail). Not ours to change; flag to its owner.
- Make 3D (Architecture project, not Family): `m3d_scenes` is **live** (applied 2026-11-02 as migration `m3d_scenes` after a rolled-back test; RLS on, anon revoked, owner-only policy, registered in `table_index`; SQL in `03 Projects/Make 3D/supabase/001_m3d_scenes.sql`). Reads Quick Detail's `sketch_details` by tag `make 3-D`, read only.
- Fishes: `fish_notes` is **live** in Family (applied 2026-11-03 as migration `fishes_fish_notes`, after its rolled-back test; RLS on, anon has no grants, family sign-in can insert and read; registered under app `fishes`; SQL in `03 Projects/Fishes/supabase/001_fish_notes.sql`). Fishes borrows the Family sign-in the same way Expansion Wars does.
- Expansion Wars: `xw_maps` is **live** in Family (applied 2026-11-03 as a manual run of `03 Projects/Expansion Wars/supabase/001_xw_maps.sql`, after its rolled-back test passed). RLS on, anon revoked, family-only policies, registered under app `expansion-wars`. The page is not wired to it yet.
- Athena's world (Family project, prefix `athena_`): `athena_saves` (one row, the family's saved game) and `athena_notes` (notes for improvement) are **applied** to the Family project (2026-11-08, pasted by Jimmy; read-only check: RLS on, one policy each, anon revoked, registered under `athena`). SQL in the `ShimmyCane/Athena-s-world` repo, `supabase/` (`test_001`, `001_athena_family`, `verify_001`). The game signs in with the family login and works offline without it. Still not verified: a real family sign-in from the app.
- 中文筆畫 (Family project, prefix `zhbh_`): `zhbh_notes` is **live** (applied 2026-11-10 as migration `zhbh_notes`, after its rolled-back test passed; RLS on, anon revoked, family sign-in can insert, read and update status; registered under app `chinese-strokes`). SQL in `03 Projects/中文笔画/supabase/` (`test_001_zhbh_notes`, `001_zhbh_notes`, `verify_001_zhbh_notes`). Verified read-only on the live project. The app is not yet wired to it (the page still saves notes on the device).
- Bar Glide (Family project, prefix `bglide_`): `bglide_scores` and `bglide_notes`, app `bar-glide`. SQL in the `ShimmyCane/Bar-Glide` repo, `supabase/` (`test_001`, `001_bglide_family`, `verify_001`). Rolled-back test passed on the live project 2026-11-09 (`RESULT: tables=2 scores=1 notes=1`). **Not applied**: waiting for Jimmy's paste and the verify table.
- Rhythm Sticks (Family project, prefix `rs_`): `rs_notes` is **live** (seen read-only 2026-11-12: RLS on, three family policies for insert, read and update status, anon has no grants, registered under app `rhythm-sticks`, 2 rows from the app). SQL in `03 Projects/Rhythm Sticks/supabase/`. The page sends notes to it when signed in with the family login; notes were read with `/read-notes-and-update` the same day.
- Critique Detail (Architecture project, prefix `dc_`): `dc_schemas`, `dc_details`, `dc_reviews`, `dc_findings`, `dc_lessons`, `dc_notes` and private bucket `dc-details` are **live** (pasted by Jimmy 2026-11-14; seen read-only the same day: RLS on, one owner policy each through `platform_is_owner()`, anon blocked, six `table_index` rows). `platform_owners` exists but had **0 rows**, so no sign-in sees data until Jimmy adds his. Round 2 (`test_002_dc`, `002_dc_round2`, `verify_002_dc`: `source_ref`, wider `source_kind`, review `status`, CSI section on rulebooks) is written, **not applied**. The page also reads Quick Detail's `sketch_details` (read only). SQL in `03 Projects/Critique Detail/supabase/`.
- Better Parenting (Family project, prefix `bp_`): `bp_notes`, `bp_scenarios`, `bp_practice`, app `better-parenting`. SQL in `03 Projects/Better Parenting/supabase/` (`test_001_bp`, `001_bp_family`, `verify_001_bp`), checked with `sql_paste_check.py`. **Not applied** (2026-11-16: the names were free; the rolled-back test was sent once and the tool's confirmation timed out, so nothing ran). The page is wired to the tables and works on the device without them.
- Our Family Compass (Family project, prefix `ofc_`): `ofc_notes`, `ofc_thoughts` (append-only), `ofc_pieces`, `ofc_framework` and private bucket `ofc-voice`, app `our-family-compass`. SQL in `03 Projects/Our Family Compass/supabase/` (`test_001_ofc`, `001_ofc_family`, `verify_001_ofc`), checked with `sql_paste_check.py`. **Not applied** (2026-11-17: names and bucket free, seen read-only; the rolled-back test was sent once and the tool's confirmation timed out). The page is wired to the tables and works on the device without them.
- Generate Clouds (Architecture project, prefix `gc_`, 2026-11-17): `gc_notes` written (owner-only through `platform_is_owner()`, registered in `table_index` as project "Generate Clouds"), **not applied**. Read-only check the same day: no `gc_` table existed; `platform_owners` had 0 rows. The rolled-back test was sent through `execute_sql` and its confirmation timed out, so nothing is verified live. Jimmy pastes by hand: `test_001_gc`, `001_gc_notes`, `verify_001_gc` in `03 Projects/Generate Clouds/supabase/`. The page signs in with plain fetch and the publishable key and sends notes when signed in; it works on the device without the table.
- Generate Clouds update (2026-11-18, read-only check): `gc_notes` is **live** (applied by Jimmy's paste): RLS on, one owner policy, anon no grants, in `table_index`, 0 rows. **Architecture auth: sign-ups are open** (`disable_signup` false, email provider only, confirmation required) and there are two accounts. So "any signed-in user" policies are unsafe in this project (anyone can create an account with the public publishable key); keep owner-only. `platform_owners` now has one row (Jimmy's sign-in account, added 2026-11-18 by a guarded insert at his request).
- Massage Map (Family project, prefix `mm_`, app `massage-map`, 2026-11-26): `mm_members` (sign-in id to person, Ying or Jimmy, set by hand), `mm_flags` (each person's liked body structures), `mm_ratings` (0 to 5 stars per technique) and `mm_member_person()`. SQL in `03 Projects/Massage Map/supabase/`: `test_001_mm_family.sql` (rolled back), `001_mm_family.sql`, `verify_001_mm_family.sql`. Rehearsed on a local Postgres 16 with Supabase-like roles and this repo's registry template: test 13 of 13 pass and leaves nothing behind; a deliberately weakened policy makes the test fail; the migration re-runs cleanly; verify gives the expected results. **Not pasted into the Family project.** Paste order: test, migration, verify; then link Ying's and Jimmy's sign-in ids by hand. The Family project already has `family_members` (names and roles, no sign-in link), so Massage Map keeps its own `mm_members`. The app's sign-in and flags are not built yet.
- Colores Azules (Architecture project, prefix `ca_`, 2026-11-27): `ca_batches`, `ca_choices`, `ca_duels`, `ca_taste` are **live** (applied as migration `ca_colores_azules_tables` from the `ShimmyCane/Colores-Azules` repo, `supabase/001_ca_tables.sql`). RLS on, anon revoked, one owner policy each through `platform_is_owner()`, registered in `table_index`. Checked: anon cannot write; a signed-in stranger sees 0 rows and cannot insert; the owner can (test rolled back). `ca_batches` is not filled yet by the page (batch_id is null). Security advisors show nothing new for these tables; the existing `platform_is_owner()` is executable by anon and signed-in users as a SECURITY DEFINER function (returns false for them, so low risk; leave as is).
- Listen to Dad (Family project, prefix `listen_`, app `listen-to-dad`, 2026-12-08): `listen_members` (sign-in to family member, set by hand), `listen_sayings`, `listen_clips`, and private bucket `listen-clips`. Applied as migration `listen_to_dad_family` after a rolled-back test; RLS on, anon revoked, registered (3 rows). Verified read-only the same day; advisors: no anon exposure from the new objects. SQL in `03 Projects/Listen to Dad/supabase/`. Notes use the shared `gen_notes` table.
- Private family projects live in ShimmyAI. Their project references and table state are not recorded here.

## How SQL gets into a database

**Current (2026-11-25):** `/supabase-setup` applies the migration directly with the Supabase tools, keeps the full SQL in the app's `supabase/` folder, then reads the tables back and runs the security advisors.

**Fallback,** when the tools time out or wait for a confirmation (this happened in remote sessions): Jimmy pastes the SQL into the dashboard's SQL editor. Check each file first with `python3 -I "02 Refs/Skills/scripts/sql_paste_check.py" <files>`, give the paste order, and mark the table "not verified" until the results come back.

_Superseded: the earlier "by hand is the default" rule and the `/supabase-link` and `/supabase-project` skills. Entries under "Current state" are dated records; their "not applied" notes may be out of date, so check the live table list. Their `03 Projects/` paths are as they were; for a graduated app the SQL is in its own repo._

## Owner-only access (no emails in the repo)

- Owner-only policies call `public.platform_is_owner()`, which checks `public.platform_owners` for `auth.uid()`. The owner's user id is added by hand in the SQL editor and is never committed. Script: `platform_owner.sql` in this folder. Run it once per project before any app migration that uses it.
- The Architecture project still has live `owner full access` policies that compare the sign-in email (projects, proposals, fee milestones, lessons, table index, sketch tables, Make 3D tables). Those are not changed by a repo commit. Changing them needs a seeded owner row, a rolled-back test and Jimmy's go-ahead.
- The Family project's live policies are mostly `true` for any signed-in user. Review before adding more owner-only data there.

## Verified vs. unverified

- Verified: the template and conventions were carried over from the ShimmyAI registry, which was used on a live project.
- Unverified in this repo: the template has not been run against a Supabase project from Index.

## Next steps

1. When a nursery project first needs data, follow `/supabase-setup`.
2. Run the template once on that project and check that `app_table_unregistered` is empty.
- QC keynotes (Architecture project, prefix `qk_`, 2026-11-20): `qk_notes` written (owner-only through `platform_is_owner()`, registered in `table_index` as project "QC keynotes"), **applied** (read-only check 2026-11-22). SQL in `03 Projects/QC keynotes/supabase/` (`test_001_qk`, `001_qk_notes`, `verify_001_qk`). The page signs in with plain fetch and the publishable key from `js/config.js`; notes stay on the device until signed in.
- Athena's Piano Companion (Family project, prefix `pc_`, 2026-11-20): `pc_takes`, `pc_playlists`, `pc_playlist_items`, `pc_projects`, `pc_notes` and private bucket `pc-takes`, app `piano-companion`. Names and bucket were free (read-only check the same day). SQL in `03 Projects/Athena's Piano Companion/supabase/` (`test_001_pc`, `001_pc_family`, `verify_001_pc`), checked with `sql_paste_check.py`. **Not applied**: Jimmy pastes by hand. Takes cannot be deleted by the family login (no delete grant); playlists, items and pieces can.
- Athena's Piano Companion update (2026-11-21, read-only check): the `pc_` SQL is **applied** by Jimmy's paste. Five tables with RLS on, bucket `pc-takes` private, five registry rows, `app_table_unregistered` empty, six takes (all uploaded), seven notes. Not verified: policy lists from `verify_001_pc` (Jimmy has not pasted them back). Round 2 will need a `002` file (soft delete, sessions, delete rights for the purge) with its own rolled-back test.
- Athena's Piano Companion round 2 (2026-11-21): `002_pc_bin_sessions.sql` written (columns `session_id`, `deleted_at` on `pc_takes`; table `pc_sessions`; delete grant and policy on `pc_takes` and on bucket `pc-takes` for the 30-day purge), with `test_002_pc` and `verify_002_pc`, checked with `sql_paste_check.py`. **Applied** (read-only check 2026-11-22: `pc_sessions`, `deleted_at` and `session_id` present).
- Massage Map (Family project, applied 2026-11-28): `mm_parts` (84 names), `mm_techniques` (16), `mm_members` (0 rows: the family login is not linked yet), `mm_choices`, `mm_feedback`, `mm_adjust` (0 rows each). Migrations 001 to 006 applied, each tested first in a rolled-back transaction. Helpers: `mm_member_person()`, `mm_is_member(p)`, `mm_is_family()`. Unique keys: (person, part_id) on choices and adjustments. Foreign keys from choices and adjustments to `mm_parts`. Lessons: `04 AI/Supabase/lessons.md`, items 23 to 26.

- Future Architect (Architecture project, prefix `fa_`, 2026-11-29): `fa_notes` is **live** (migration `fa_notes_owner_log`; RLS on, anon revoked, owner-only through `platform_is_owner()`, registered in `table_index`; 8 backfilled rows with reconstructed context). Written from the page after an email and password sign-in with the publishable key, and read back by the owner. Test: rolled back, owner sees rows, non-owner sees none.
- My Curiosities (Family project, prefix `mc_`, app `my-curiosities`, 2026-12-22): 12 tables applied as migration `mc_tutor`. App layer (8 tables) for a signed-in family role; tutor layer (`mc_observations`, `mc_plans`, `mc_rules`, `mc_runs`) has RLS on and no browser grants, so the advisor's "RLS enabled, no policy" notice for them is expected. Test 31/31 live. SQL in `03 Projects/My Curiosities/supabase/`.
- My Curiosities (2026-12-22): `mc_repo_notes` (tutor layer, migration `mc_repo_notes`, `002_mc_repo_notes.sql`), 22 notes loaded from the open public tickets.
- Critical Chinese Reader (Family project, prefix `ccr_`, app `critical-chinese-reader`, 2026-12-25): `ccr_articles` and `ccr_checks` are **live** (migration `ccr_tables`; RLS on, anon revoked, policies ask `family_role() = 'owner'`; the original text has no update grant; registered). Rolled-back test 9 of 9. SQL in the `ShimmyCane/Critical-Chinese-Reader` repo, `supabase/`.
  - 2026-12-26: `ccr_voice_notes` and the private bucket `ccr-voice` added (migration `ccr_voice`, owner only, rolled-back test 8 of 8).
