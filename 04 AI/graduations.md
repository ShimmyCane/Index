# Graduations

Projects that left the nursery for their own repo. One section each, from the checklist in `02 Refs/Skills/graduate_project.md` (`/graduate-project`). Ticked only when done or checked.

## Done before the skill existed

Recorded 2026-11-10 from git history, the home page and the registry. Steps 3–5 (copy, repo, Pages) are inferred from the live repo and the home-page link, not re-checked one by one.

| Project | Repo | Left Index | Home page | Registry | Notes |
|---|---|---|---|---|---|
| Expansion Wars | `ShimmyCane/Expansion-Wars` | commit 0a26aef | Games, Pages link | fixed 2026-11-10 | |
| Felix Maze | `ShimmyCane/Felix-Maze` | commit 0a26aef | Games, Pages link | fixed 2026-11-10 | |
| Fishes | `ShimmyCane/Fishes` | commit 0a26aef | Games, Pages link | fixed 2026-11-10 | registry also has an older lowercase `shimmycane/fishes` row |
| Make 3D | `ShimmyCane/Make-3D` | commit 6733b4e | Architecture, Pages link | uses the Architecture project's `table_index` | |
| Growth (with Paper Again) | `ShimmyCane/Growth` | commit 6733b4e | Architecture, Pages link | — | |
| Increment Viewer | `ShimmyCane/Increment-Viewer` | commit 6733b4e | Architecture, Pages link | already pointed at its repo | |
| Athena's world | `ShimmyCane/Athena-s-world` | PR #156, 2026-11-10 | Games, Pages link | fixed 2026-11-10 | |
| Bar Glide | `ShimmyCane/Bar-Glide` | PR #156, 2026-11-10 | Games, Pages link | fixed 2026-11-10 | `bglide_*` SQL not applied yet; lives in the repo now |
| Chinese Character Sudoku | `ShimmyCane/Chinese-Character-Sudoku` | PR #156, 2026-11-10 | Learning, Pages link | no tables | 中文笔画 keeps copies of its CSS and stroke helper |
| Voice | `ShimmyCane/Voice` | PR #156, 2026-11-10 | Learning, Pages link | no tables yet | Adventure keeps copies of its sound engine and script format |
| What to Cook | `ShimmyCane/What-to-Cook` | PR #156, 2026-11-10 | Family, Pages link | fixed 2026-11-10 | |

Not checked for these: whether each repo has a README and a stand-alone `CLAUDE.md` (step 2). Check when next working in one.

## Removed from the nursery 2026-11-24

Nine projects had already been copied out and linked from the home page by hand, but their nursery folders were still here. Removed after checking the home-page link and that each Pages site returns 200. Repo names read from the home page links; registry and README steps not re-checked.

| Project | Repo | Home page |
|---|---|---|
| Adventure | `ShimmyCane/Adventure` | Pages link |
| Better Parenting | `ShimmyCane/Better-Parenting` | Pages link |
| Critique Detail | `ShimmyCane/Critique-Detail` | Pages link |
| Felix Gear Wars | `ShimmyCane/Felix-Gear-Wars` | Pages link |
| Generate Clouds | `ShimmyCane/Generate-Clouds` | Pages link |
| Our Family Compass | `ShimmyCane/Our-Family-Compass` | Pages link |
| Paper Airplanes x A-10 Warthog | `ShimmyCane/Paper-Airplanes-x-A-10-Warthog` | Pages link |
| Rhythm Sticks | `ShimmyCane/Rhythm-Sticks` | Pages link |
| 中文笔画 | `ShimmyCane/Chinese-Character-Strokes` | Pages link |

## Left the nursery 2026-11-25

Nursery folders removed in commit 8bdee36. Each Pages site answered 200 on 2026-11-25. The checklist steps were not recorded or re-checked.

| Project | Repo | Home page | Still open |
|---|---|---|---|
| Athena's Piano Companion | `ShimmyCane/Athena-s-Piano-Companion` | Games, Pages link | records |
| Felix Continents | `ShimmyCane/Felix-Continents` | Games, Pages link | LICENSE check, records |
| Felix Stickers | `ShimmyCane/Felix-Stickers` | Games, Pages link | records |
| Make-3D x Construct | `ShimmyCane/Make-3D-x-Construct` | Architecture, Pages link | records |
| Mind Palace | `ShimmyCane/Mind-Palace` | Learning, Pages link | records |
| QC keynotes | `ShimmyCane/QC-keynotes` | Architecture, Pages link | records |

## Next graduations

## Colores Azules → ShimmyCane/Colores-Azules   (started 2026-12-28; home section Architecture, chosen by Jimmy; repo name is the default, not yet confirmed)
- [x] 1 Ready check (Claude, 2026-12-28): no link leaves the folder (only a pointer in its own CLAUDE.md to `04 AI/Colores Azules/`, which does not exist yet, so step 2 creates `ai/`); privacy scan of the folder: 0 block, nothing flagged; headless check from file:// at 1180, 768 and 390 px: zero page or console errors, no horizontal scroll. No `private/` folder. Database: Architecture Supabase project (`xabgankckrcuhcgdolrg`), owner-only sign-in, `ca_*` tables live per the schematic, publishable key only. Open for Jimmy before step 2: repo name (default `Colores-Azules`), home section (Games, Learning, Family or Architecture), and the convo v0.3 questions (anchor, styles, palette size, dominance, calibration, merge). Photo licences are still open.
- [x] 2 Prepare the folder (Claude, 2026-12-28, branch claude/friendly-planck-0yt5gs): README, `.nojekyll`, standalone CLAUDE.md, `ai/brief.md` and `ai/lessons.md`, self-contained skills `review-notes-and-update` and `review-tickets` (repo name `Colores-Azules`). Page unchanged.
- [x] 3 Copy into its own folder (done, 2026-12-28, by Claude into a clone of the new repo)
- [x] 4 Create the public repo and push (repo created by Jimmy; pushed to `main` as 861cee3, commit "Graduate from Index")
- [x] 5 Turn on GitHub Pages (manual, Jimmy): live at https://shimmycane.github.io/Colores-Azules/ (200 on 2026-12-28; no page errors and no horizontal scroll at 375, 768 and 1180 px)
- [x] 6 Database pointers (Claude, 2026-12-28): Architecture project, not Family. Its registry is `table_index` (no repo column), and `ca_batches`, `ca_choices`, `ca_duels`, `ca_taste` are already registered as project "Colores Azules". Sign-in is password based, so no Auth redirect change.
- [x] 7 Home page link (Claude, 2026-12-28): tile moved from Nursery to Architecture in `index.html`, `categories/architecture.html` and `categories/nursery.html`, pointing at the new site. Merged in #478, version 2026.12.28b.
- [x] 8 Other places that point at the old folder, and THIRD-PARTY.md (Claude, 2026-12-28): `04 AI/Supabase/brief.md` names the repo; no THIRD-PARTY rows (no vendored code); the nursery schematic line stays until step 9
- [x] 9 Remove from the nursery (Claude, 2026-12-31): `03 Projects/Colores Azules` removed after checking that every file is in the new repo, which has since moved ahead. AI notes in `04 AI/Graduated/Colores Azules/`.
- [x] 10 Record (Claude, 2026-12-31).


## Felix skittles → ShimmyCane/Felix-skittle-piano   (started 2026-12-25)
- [x] 1 Ready check (Claude): paths stay inside the folder (the only outside links were pointers in the schematic and the CLAUDE.md, now fixed); no private/ folder; privacy scan 0 blocking, no findings for the folder; no database, notes stay on the device; the page passes the smoke checks at 390, 768 and 1180 px.
- [x] 2 Prepare the folder (Claude, merged in #449): README, `.nojekyll`, standalone CLAUDE.md, `ai/brief.md` and `ai/lessons.md` copied in. Home section chosen: Games. Repo name: `Felix-skittle-piano` (chosen by Jimmy, created from chat). Open items for Jimmy: the new repo's licence (none set yet; the nursery's LICENSE is GPL-3.0 and does not apply to linked repos); `js/app.js` still points its file-only share link at the nursery URL (fixed at step 8 with a version bump).
- [x] 3 Copy into its own folder (done by Claude, 2026-12-25, from the merged folder)
- [x] 4 Create the public repo and push (repo created by Jimmy; pushed by Claude to `main`, commit 6d2cacd)
- [x] 5 Turn on GitHub Pages (manual, Jimmy): live at https://shimmycane.github.io/Felix-skittle-piano/ (200, version 0.5.0, checked 2026-12-25)
- [ ] 6 Database pointers: not needed (no database)
- [x] 7 Home page link (Claude): tile moved from Nursery to Games, pointing at the new site (also categories/games.html; removed from categories/nursery.html)
- [x] 8 Other pointers and THIRD-PARTY.md (Claude, 2026-12-25): the three THIRD-PARTY rows now say Moved to ShimmyCane/Felix-skittle-piano; the ai_task_tracker synthesizer note points at the new repo; categories/nursery.html entry removed. Still open, in the new repo: the share-link address in `js/app.js` still names the nursery URL (a file-only fallback).
- [x] 9 Remove from the nursery (Claude, 2026-12-25): `03 Projects/Felix skittles` removed; its AI notes moved to `04 AI/Graduated/Felix skittles/`; both schematics updated
- [x] 10 Record (Claude, 2026-12-25): this section; the live site and the removal are in the PR for step 9



## English Class → ShimmyCane/English-Class   (started 2026-12-12)
- [x] 1 Ready check (Claude): paths stay inside the folder; no private/ folder; privacy scan has no blocking findings (two DOI numbers flagged, not phone numbers); browser checks pass at 390 and 768 px.
- [x] 2 Prepare the folder (Claude, #349; refreshed 2026-12-28 for Story steps and the books, with the two review skills). Repo name `English-Class`; home section Learning (both chosen by Jimmy).
- [x] 3 Copy into its own folder (done by Claude, 2026-12-28, from the refreshed folder)
- [x] 4 Create the public repo and push (repo created by Jimmy; pushed by Claude to `main`, commit b7b4ad1)
- [x] 5 Turn on GitHub Pages (manual, Jimmy): live at https://shimmycane.github.io/English-Class/ (200, checked 2026-12-28)
- [x] 6 Database pointers (Claude, 2026-12-28): 10 `ec_*` registry rows now name `ShimmyCane/English-Class`; sign-in is password based, so no redirect URL to add
- [x] 7 Home page link (Claude, 2026-12-28): tile moved from Nursery to Learning (also categories/learning.html and nursery.html)
- [x] 8 Other pointers and THIRD-PARTY.md (Claude, 2026-12-28): rows say Moved; `ec_people` view was unregistered and is now registered
- [x] 9 Remove from the nursery (Claude, 2026-12-28): folder removed after the copy was compared file by file; AI notes in `04 AI/Graduated/English Class/`
- [x] 10 Record (Claude, 2026-12-28). Open: the new repo has no licence file.

Open items that travel with the project: the 24 new passage questions need a person's spot-check; the reading grade estimates are rough; the live build has not been checked from the build session.

## Athena's Sing Along → ShimmyCane/Athena-s-Piano-Companion   (started 2026-12-21)
Merged into the existing Piano Companion repo, now named Athena's Musical Companion (the repo name stays so its Pages address does not change). No new repo was created.
- [x] 1 Ready check (Claude): paths inside the folder (only a self-link to `play along/`); privacy scan on the folder: 0 block, nothing flagged; the 14 review hits are other projects.
- [x] 2 Prepare the folder (Claude): copied into `sing/` with `ai/` (brief, lessons, planning); its own CLAUDE.md, schematic, convo, research, archive, tests and SQL come with it. Node tests pass (songs, chord, duet, savefile, smf, smfwrite, sustain, take).
- [x] 3 Copy into its own folder (Claude did it, not Jimmy: the copy is `sing/` in the existing repo, as Jimmy asked)
- [x] 4 Create the public repo and push: not needed; Jimmy asked to merge into `ShimmyCane/Athena-s-Piano-Companion`, merged as a8e9a73 (PR #4).
- [x] 5 Turn on GitHub Pages: already on for that repo. Checked 2026-12-21: `/`, `/sing/index.html` and `/sing/play%20along/index.html` return 200 with no page errors at 390 px.
- [x] 6 Database pointers (Claude): `app_table_registry` rows for app `sing-along` (`sg_notes`, `sg_version_log`) now name `ShimmyCane/Athena-s-Piano-Companion`. Tables, data and policies unchanged. No auth redirect change needed (the origin is the same).
- [x] 7 Home page link (Claude): the Athena section tile is now "Athena's Musical Companion" (same address). The Sing Along tile in Learning is removed: the Sing along page is a tile inside the Musical Companion's home.
- [x] 8 Other pointers and THIRD-PARTY.md (Claude, 2026-12-28): rows say Moved; `ec_people` view was unregistered and is now registered
- [x] 9 Remove from the nursery (Claude, 2026-12-28): folder removed after the copy was compared file by file; AI notes in `04 AI/Graduated/English Class/`
- [x] 10 Record (Claude, 2026-12-28). Open: the new repo has no licence file.

## Family Priorities → ShimmyCane/Family-Priorities   (started 2026-12-25; finished 2026-12-28)
Public repo created by Jimmy on the GitHub form (visibility chosen there). Files pushed straight to `main` by Claude, as Jimmy asked. Section chosen by Jimmy on 2026-12-28: Family. (An earlier version of this section said Learning and quoted another project's Pages address; both were wrong and are corrected here.)
- [x] 1 Ready check (Claude): no link leaves the folder; no `private/` folder; privacy scan of the folder: 0 block, nothing flagged for it; one list name reworded in the published to-do (not in the nursery copy).
- [x] 2 Prepare the folder (Claude): app at version 0.1.7 (build 2026-12-25-1), standalone CLAUDE.md, README, `.nojekyll`, `ai/` (brief, lessons), self-contained skills `review-notes-and-update` and `review-tickets`.
- [x] 3 Copy into its own folder (Claude, into the clone): contents only, no `private/` (none exists).
- [x] 4 Create the public repo and push: repo created by Jimmy; pushed to `main` as 131d191 (checked 2026-12-28 with `git ls-remote`: HEAD is 131d191).
- [x] 5 Turn on GitHub Pages (manual, Jimmy): live at https://shimmycane.github.io/Family-Priorities/ (HTTP 200 on 2026-12-28; keep the repo's capital letters in the address).
- [x] 6 Database pointers (Claude): six `app_table_registry` rows for app `family-priorities` name `ShimmyCane/Family-Priorities` (checked 2026-12-28). Tables, data and policies unchanged. Origin is the same, so no auth change.
- [x] 7 Home page link (Claude, 2026-12-28): tile moved from Nursery to Family in `index.html`, with `categories/family.html` added and `categories/nursery.html` entry removed. Shape, colour and size unchanged.
- [x] 8 Other pointers (Claude, 2026-12-28): both schematics and the Graduated note updated. THIRD-PARTY.md: no rows for this project (it has no vendored code and no web fonts). Open: the migration SQL in the nursery (`supabase/001_fp.sql`, `test_001_fp.sql`) names `ShimmyCane/Index` in its registry rows; the live registry is already correct. The repo copy of the SQL is not changed here, because this session cannot push to that repo.
- [x] 9 Remove from the nursery (Claude, 2026-12-28): `03 Projects/Family Priorities` removed after the copy was compared file by file (app code, CSS and `index.html` identical; `CLAUDE.md`, `schematic.md` and `todo.md` differ only by the standalone rewrite and the reworded list name). AI notes moved to `04 AI/Graduated/Family Priorities/`.
- [ ] 10 Record (Claude, 2026-12-28): this section. Open for Jimmy: choose a licence for the repo (none set; the nursery's LICENSE is GPL-3.0 and does not apply to linked repos).

## Critical Chinese Reader → ShimmyCane/Critical-Chinese-Reader   (started 2026-12-28)
Section: Learning (chosen by Jimmy on 2026-12-28). Repo name is the default, confirmed by Jimmy when he created the repo.
- [x] 1 Ready check (Claude, 2026-12-28): entry page `index.html` at the root; no `private/` folder; privacy scan of the folder: 0 block, 0 review; no path leaves the folder; smoke test 80 of 80. Essay text is not in the repo. Open for Jimmy: the database notes say anyone with the family password can read private texts (owner role = family login); the public repo does not expose them, but check before sharing the page widely.
- [x] 2 Prepare the folder (Claude, PR #481, not merged; its content went to the repo directly): README, `.nojekyll`, `.gitignore`, standalone CLAUDE.md, `ai/` (brief, lessons), licence notices for CC-CEDICT and OpenCC (the CC BY-SA text is the copy in the `cedict-json` npm package), self-contained skills `review-notes-and-update` and `review-tickets`.
- [x] 3 Copy into its own folder (Claude, 2026-12-28, from the prepared branch; the repo was attached to the session and pushed to `main`)
- [x] 4 Create the public repo and push: repo created by Jimmy (public); pushed to `main` as 25250ec, "Graduate from Index" on top of the repo's initial commit.
- [x] 5 Turn on GitHub Pages (manual, Jimmy): live at https://shimmycane.github.io/Critical-Chinese-Reader/ (HTTP 200 at 375, 768 and 1180 px on 2026-12-28; no page errors, no horizontal scroll).
- [x] 6 Database pointers (Claude, 2026-12-28): five `app_table_registry` rows for `critical-chinese-reader` (`ccr_articles`, `ccr_checks`, `ccr_voice_notes`, `family_role`, `gen_notes`) now name `ShimmyCane/Critical-Chinese-Reader`. Tables, data and policies unchanged. Origin is the same, so no auth change. Not checked: the unregistered list for `ccr_` tables.
- [x] 7 Home page link (Claude, 2026-12-28, this PR): tile moved from Nursery to Learning, href to the Pages site; `categories/learning.html` gains it; `categories/nursery.html` loses it.
- [x] 7b Tile sweep (Claude, 2026-12-28): no tile of a graduated project is left in Nursery; Nursery now holds only projects that have not graduated.
- [x] 8 Other pointers and THIRD-PARTY.md (Claude, 2026-12-28): the three THIRD-PARTY rows say Moved (rows kept); the Supabase brief names the repo; both schematics and the Graduated note updated; `ai_task_tracker.md` points at the repo.
- [x] 9 Remove from the nursery (Claude, 2026-12-28): `03 Projects/Critical Chinese Reader` removed after every file was compared with the repo (only `CLAUDE.md` differs, rewritten to stand alone). AI notes in `04 AI/Graduated/Critical Chinese Reader/`.
- [x] 10 Record (Claude, 2026-12-28): this section. No new lesson for the pool from this graduation beyond what `ai/lessons.md` already holds. Open for Jimmy: the family-password note under step 1.

## Drawing on Vellum → ShimmyCane/Drawing-on-Vellum   (started 2026-12-25)
- [x] 1 Ready check (Claude): no `private/` folder; privacy scan of the published files clean (no emails beyond example.com test addresses, no secret keys; the publishable key is only in `js/data/cloud.js`).
- [x] 2 Prepare the folder (Claude): README, `.nojekyll`, standalone CLAUDE.md, `ai/` (brief, lessons), skills `review-notes-and-update` and `review-tickets`. The 1.7.0 and 0.12.0 folders stay in the Index history.
- [x] 3 Copy into its own folder (Claude, into the clone).
- [x] 4 Create the public repo and push: repo created by Jimmy; pushed to `main` (0d0e099), then fixes 39d88a4 and the test fix b9d26a2.
- [x] 5 Turn on GitHub Pages (Jimmy): live at https://shimmycane.github.io/Drawing-on-Vellum/ (HTTP 200 on 2026-12-25; the lowercase address is 404, so keep the GitHub casing).
- [x] 6 Database pointers (Claude): 15 `app_table_registry` rows for `drawing-on-vellum` now name `ShimmyCane/Drawing-on-Vellum`; `app_table_unregistered` shows no `vl` table. Tables, data and policies unchanged.
- [x] 7 Home page link (Claude): `href` changed in `index.html` and `categories/nursery.html` (PR #461, merged). Tile moved from Nursery to Architecture on 2026-12-28 (draft PR, section chosen by Claude for Jimmy to confirm).
- [x] 8 Other pointers and THIRD-PARTY.md (Claude): both schematics, `04 AI/ai_task_tracker.md`; THIRD-PARTY rows for three.js and pdf.js point to the new repo (both licence files are there); the Spark row stays and says its only copy is in the 1.7.0 archive, not used by 2.1.0. No `04 AI/Supabase/brief.md` pointer existed.
- [x] 9 Remove from the nursery (Claude): `03 Projects/Drawing on Vellum` and `04 AI/Drawing on Vellum` removed (history stays in git). Re-run of the pointer grep: no live pointer left.
- [x] 10 Record (Claude): lessons added to `04 AI/lessons_pool.md` and to the repo's `ai/lessons.md`.

## Shimmy Specs → merged into Proposal_Drafter `specs/` (private)   (2026-12-31, asked by Jimmy)
- [x] Copied, with AI notes and the `pm-check` skill; its tests pass there
- [x] Home tile, nursery folder, schematics and tracker updated
- No public page. Database tables are unchanged. History stays in this repo's git.
- Still to do if wanted: the Shimmy Specs mentions in `02 Refs/` (skills index, deprecated index, refs schematic)
