Purpose:
The nursery for small programs. Each one is a seed that starts here. When it matures, Jimmy copies it into its own repo by hand and builds it up there. Projects are independent of each other.

Per-project layout:
- schematic.md — design and requirements
- convo/ — clarifying Q&A, one file per round (`convo vX.Y.md`), never compacted
  - For decision rounds, the preferred way is an answer page: suggested options plus "Other, in my own words", saved to the project's store. Claude reads the answers back and writes them into the convo file. See `02 Refs/Workflow/convo answer page.md`.
- CLAUDE.md — short pointer file for Claude Code (added by `/start-project` or `/claude-review-project`)
- the app or code itself
- AI notes live in `04 AI/<Project>/`

Status key (set one per project):
idea → MVP → device-tested → in use → graduated (copied to its own repo) → retired

Schematic (updated 2026-11-25):

Main website (not a seed):
- Index/: this project folder is for the main website. Styles and scripts of the home page (root `index.html`), its code summary, and rules for changing it. (`schematic.md`, `CLAUDE.md`, `css/`, `js/`, `index_summary.html`; the category page builder (`tools/`) and its styles and ⚙️ script (`categories.css`, `categories.js`). The generated category pages are in `categories/` at the repo root.)

Nursery projects:
- ShimmyPDF/: status: MVP 0.1.0 (2026-12-31; headless-tested only; share-link database applied, not yet tried from the app). Track B. A light online PDF markup tool for reports and architecture sets: markup, scale and dimensions, save and print, compare with clouds, snip and vector paste, summary JSON, 3-D viewport, share links. Answers in `convo/convo v0.2.md`. (`index.html`, `js/`, `css/`, `vendor/`, `tests/`, `supabase/`, `database.json`, `CONTRACT.md`, `schematic.md`, `CLAUDE.md`, `convo/`; AI notes in `04 AI/ShimmyPDF/`)
- Shimmy Specs/ — status: MVP built (phases 0–4 and P2–P4 in `mvp tasks.md`; P1 summary page not run); accounts and cloud saving built (convo v0.3). A web app that guides the process of writing CSI specs: project summary, code analysis, keynotes and PPD drive the section list; each section gets a schematic of questions; decisions keep their alternatives and impacts; then a three-part draft. Database: Architecture project, six `ss_` tables, all indexed in `table_index`. Open: first section template (roofing), Jimmy's config values in `index.html`, Google/Microsoft sign-in later. Body of knowledge in `knowledge/`, goals in `todo.md`, MVP design in `mvp schematic.md`, build list in `mvp tasks.md`, questions in `convo/convo v0.3.md`. (`schematic.md`, `CLAUDE.md`, `convo/`, `supabase/`)
- Cheetah Simulator/: status: MVP 0.4.0 (2026-11-26; stages 1 and 2 playable). Track A. A game where a child lives a cheetah's whole life, ten minutes a stage, with a world roll that changes each life and a look that grows up with the cheetah. Female and male paths are designed, not built. Research in `research/`; questions in `convo/convo v0.2.md`; next items in `todo.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `todo.md`, `research/`, `convo/`)
  - V2 Gibbon Swing/: idea; started 2026-11-25, nothing built. Track A. Swing and jump through the canopy.
  - V3 Sea Turtle Race/: idea; nothing built. Track A. Hatchlings race from nest to sea.
  - V4 Golden Eagle Dive/: idea; nothing built. Track A. Ride rising air, aim and dive.
  - Each has `schematic.md`, `CLAUDE.md` and `convo/` (no research folder yet).
- Listen to Dad/ — status: MVP 0.2.0 (2026-12-08; grid, layers, people, sound booth, lab, ⚙️ drawer; family database sign-in and sync, notes for improvement, version log; real family sign-in and iPad not yet tried). Track A. Answers in `convo/convo v0.1.md` and `convo/convo v0.2.md`. A family grid of short voice reminders (brush teeth, poop, shower, eat, leaving soon), each in layers of intensity, recorded in each family member's own voice. Starts from the Voice repo's Kokoro setup for default voices. Real voice clips stay out of the public repo. (`schematic.md`, `CLAUDE.md`, `convo/`; AI notes in `04 AI/Listen to Dad/`)
- Future Architect/ — status: MVP 0.2 (2026-11-29; `index.html` page: twelve scenarios (three per stage) with motives, considerations, failure modes and delay clocks, thirty wrenches, and a choose-your-adventure mode; smoke-tested; home page tile added). Track B (confirmed). A philosophical, tabletop-style game-master framework: pre-set scenarios across four AI stages (now, tool, sector, execution), a role lens, and "wrenches" that break the plan, across the whole ecosystem (clients, finance, design, build, government and law, labour, land). Words first, not technical. Table format: a web page the AI runs. Research at 101 in `01 Research Library/round 1 research/`; first wrench deck in `wrenches.md`. V2 idea, recorded only: a choose-your-adventure reading experience. Answers in `convo/convo v0.1.md`, round 2 in `convo/convo v0.2.md`. (`schematic.md`, `CLAUDE.md`, `wrenches.md`, `00 Project Framework/`, `01`–`07`, `framework.html`, `convo/`; AI notes in `04 AI/Future Architect/`) Framework merged in from the Future Work Simulator (see `schematic.md`, Framework section); visual map `framework.html`.
- Colores Azules/ — status: MVP 0.1 (2026-11-26; one page, `index.html`: grid of 16, swipe, palette with hex copy; photos link to search; tournament next). Track B. Answers in `convo/convo v0.1.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `convo/`)
- Felix dice game/ — status: MVP 0.1 (2026-12-12; `index.html` board with artificial and real dice, log on this device). Track A. A daytime routine board: roll a dice, follow the path to a routine box (homework, brush teeth, write Chinese, read, piano, play, sleep), do it, and log it by date. Artificial or real dice. Questions in `convo/convo v0.1.md`. (`schematic.md`, `CLAUDE.md`, `database.json`, `convo/`)
- Massage Map/ — status: MVP, build 0.1.0 (2026-11-25; foot map, EN and 中文 technique sets; placeholder drawing). A picture-first massage guide: tap a body part (foot first: sole, top, side, ankle), zoom in, watch a looping film of press points, direction and heat, read a wiki of research with links, and 1 to 5 star ratings for Ying and Jimmy. Track A. Not medical advice. Questions in `convo/convo v0.1.md`. (`schematic.md`, `CLAUDE.md`, `convo/`)

- Athena's Sing Along/ — graduated 2026-12-21 into `ShimmyCane/Athena-s-Piano-Companion` (folder `sing/`, now part of Athena's Musical Companion); this nursery copy is removed in the next PR. Status at the move: 0.2.5 (MVP 0.1.0 on 2026-12-14; `index.html`: one circle, silent count-in, guide tone, YIN pitch in cents, kind sentence, take replayed with the line under it; headless-tested, not tried on an iPad; takes on device, database planned in `database.json`; tile on the Nursery list). Track A (confirmed). Tagline: *Sing along with Athena*. A listening-first vocal practice companion: record one take, compare with an ideal pitch line (accuracy and note length), hear the feedback as sound with minimal UI; plus a framework for future voice-practice tools. Research in `research/` (101, no web links yet). Answers in `convo/convo v0.2.md`. (`index.html`, `js/`, `css/`, `schematic.md`, `CLAUDE.md`, `database.json`, `research/`, `convo/`; AI notes in `04 AI/Athena's Sing Along/`)


- Chinese Worksheets/ — status: layout notes and two sample generators (2026-12-27): `templates/` A (spec only), B and C. Graduated: since 2026-12-28 Ying's template is the one worksheet template and lives in `ShimmyCane/Chinese-Character-Strokes` (`js/sheet-draw.js`); A, B and C are archived there. The live worksheets are built in `ShimmyCane/Chinese-Character-Strokes`; the tutor's capability card for it is in `My Curiosities/capabilities/Chinese/`.
- My Curiosities/ — the family tutor: `research/` (topic map and notes), `planning/` (charter, repo map, tickets, ideas), `palace/` (added 2026-12-22). `research/chinese-at-home/` (added 2026-12-31): options for spoken Chinese at home. Since 2026-12-25 also the caretaker of the repos: `planning/caretaker.md`, `tech_debt.md`, `territories.md`, and `books/`. App status: MVP 0.2.0 with 20 Questions (2026-12-22; first built 0.1.0, 2026-12-11; `index.html`: intake, one prompt a day at a time, one room, capstones and memories, device storage only; smoke-tested at phone and iPad widths). Track A. A family learning framework: a mind map of rooms, a tutor tuned to each family member's profile, and capstones as tangible memories. Database drafted (`database.json`, planned); not applied. Questions in `convo/convo v0.1.md` to `v0.3.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `database.json`, `convo/`; AI notes in `04 AI/My Curiosities/`)
- Science Pool/: status: MVP (2026-12-30; first worksheet, `garlic/`: why pickled garlic turns blue-green, 10 pages, colour HTML and PDF plus a grown-up key; not yet tried or printed). Track A. Science worksheets from kitchen and garden questions. Questions in `convo/convo v0.1.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `tools/build.js`, `fonts/`, `garlic/`, `convo/`; AI notes in `04 AI/Science Pool/`)

Notes:
- Moved out 2026-12-31: Chinese Check, now `check.html` and `tools/lesson/` in `ShimmyCane/Chinese-Character-Strokes`.
- Deleted from the nursery 2026-12-25: Salmon Leap (no new framework items; lessons kept in `04 AI/Salmon Leap/lessons.md`; history in git).
- Moved out 2026-12-31: Chinese Check, now `check.html` and `tools/lesson/` in `ShimmyCane/Chinese-Character-Strokes`.
- Deleted from the nursery 2026-12-25: Drafting (lessons kept in `04 AI/Drafting/lessons.md` and `04 AI/lessons_pool.md`; history in git).
- Graduated to their own repos (history stays in git). All are under `ShimmyCane/`.
  - 2026-11-10 and earlier: Athena-s-world, Bar-Glide, Chinese-Character-Sudoku, Voice, What-to-Cook, Expansion-Wars, Felix-Maze, Fishes, Make-3D, Growth (with Paper Again), Increment-Viewer.
  - 2026-11-24: Adventure, Better-Parenting, Critique-Detail, Felix-Gear-Wars, Generate-Clouds, Our-Family-Compass, Paper-Airplanes-x-A-10-Warthog, Rhythm-Sticks, Chinese-Character-Strokes (中文笔画).
  - 2026-11-25: Athena-s-Piano-Companion, Felix-Continents, Felix-Stickers, Make-3D-x-Construct, Mind-Palace, QC-keynotes.
  - 2026-12-25: Felix-skittle-piano (Felix skittles, 0.5.1).
  - 2026-12-25: Drawing-on-Vellum (2.1.0), Pages at https://shimmycane.github.io/Drawing-on-Vellum/.
  - 2026-12-28: English-Class, https://shimmycane.github.io/English-Class/.
  - 2026-12-28: Family-Priorities, https://shimmycane.github.io/Family-Priorities/ (home page: Family).
  - 2026-12-28: Critical-Chinese-Reader, https://shimmycane.github.io/Critical-Chinese-Reader/ (home page: Learning).
  - Steps for the next one: `/graduate-project`. Their AI notes: `04 AI/Graduated/`. Their third-party parts stay listed in `THIRD-PARTY.md`.
- Home page: the six 2026-11-25 graduates now link to their own sites, under Games, Learning and Architecture.
- The root `index.html` lists nursery projects in its Nursery section. Add a tile when a project gets a page.
- This repo is public. Keep private data out of every project. See `CLAUDE.md`.
- When new projects are added, add an entry here describing their intent and location.
