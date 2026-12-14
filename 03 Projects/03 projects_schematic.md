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
- Index/: this project folder is for the main website. Styles and scripts of the home page (root `index.html`), its code summary, and rules for changing it. (`schematic.md`, `CLAUDE.md`, `css/`, `js/`, `index_summary.html`)

Nursery projects:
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
- Salmon Leap/ — status: V1 to V5 built (2026-11-18). A bronze statue of an Atlantic salmon leaping up, in five versions: narrative and massing, refined narrative and set-up, concept and details seen from every side, details, the ground. V10 (movement, rendering, atmosphere) and V15 (sound) are planned. Track B. Questions in `convo/convo v0.1.md`. (`index.html`, `js/`, `tools/`, `samples/`, `research/`, `schematic.md`, `CLAUDE.md`, `todo.md`, `convo/`)
- English Class/ — status: MVP 0.1 (build 2026-12-11-1; family device test pending). Track A, Family database (`ec_*`), one shared family login, a record per family member. Reading and Writing with AI: a family tutoring applet. Modules A to D, a record and a reading log. Generic lessons in the repo; the learner's record in the database. Answers in `convo/convo v0.2.md` and `convo v0.3.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `database.json`, `content/`, `js/`, `css/`, `tools/`, `supabase/`, `convo/`; AI notes in `04 AI/English Class/`)
- Drafting/ — status: MVP 0.2 (2026-11-18; DXF blocks, line types (.LIN), hatch patterns (.PAT), ortho dimensions, linter, separate line-type and hatch viewers; 19 Node tests and ezdxf audit pass; not opened in AutoCAD or Revit yet). Tile on the Nursery list. An asset generator for drawings: reads a detail or a Make-3D model from the architecture library (read only), interprets it as 2-D, and exports DXF blocks, `.LIN` line types, `.PAT` hatch patterns and 3-D DXF meshes for AutoCAD and Revit, with a linter (legibility score) and a DXF viewer. Track B. Research on DXF, LIN, PAT and Revit import in `research/`. Questions in `convo/convo v0.1.md`. (`schematic.md`, `CLAUDE.md`, `research/`, `convo/`)

- Athena's Sing Along/ — status: idea (2026-12-14; nothing built). Track A (proposed). Tagline: *Sing along with Athena*. A listening-first vocal practice companion: record one take, compare with an ideal pitch line (accuracy and note length), hear the feedback as sound with minimal UI; plus a framework for future voice-practice tools. Research in `research/` (101, no web links yet). Questions in `convo/convo v0.1.md`. (`schematic.md`, `CLAUDE.md`, `research/`, `convo/`; AI notes in `04 AI/Athena's Sing Along/`)

- My Curiosities/ — status: MVP 0.1.0 (2026-12-11; `index.html`: intake, one prompt a day at a time, one room, capstones and memories, device storage only; smoke-tested at phone and iPad widths). Track A. A family learning framework: a mind map of rooms, a tutor tuned to each family member's profile, and capstones as tangible memories. Database drafted (`database.json`, planned); not applied. Questions in `convo/convo v0.1.md` to `v0.3.md`. (`index.html`, `schematic.md`, `CLAUDE.md`, `database.json`, `convo/`; AI notes in `04 AI/My Curiosities/`)

Notes:
- Graduated to their own repos (history stays in git). All are under `ShimmyCane/`.
  - 2026-11-10 and earlier: Athena-s-world, Bar-Glide, Chinese-Character-Sudoku, Voice, What-to-Cook, Expansion-Wars, Felix-Maze, Fishes, Make-3D, Growth (with Paper Again), Increment-Viewer.
  - 2026-11-24: Adventure, Better-Parenting, Critique-Detail, Felix-Gear-Wars, Generate-Clouds, Our-Family-Compass, Paper-Airplanes-x-A-10-Warthog, Rhythm-Sticks, Chinese-Character-Strokes (中文笔画).
  - 2026-11-25: Athena-s-Piano-Companion, Felix-Continents, Felix-Stickers, Make-3D-x-Construct, Mind-Palace, QC-keynotes.
  - Steps for the next one: `/graduate-project`. Their AI notes: `04 AI/Graduated/`. Their third-party parts stay listed in `THIRD-PARTY.md`.
- Home page: the six 2026-11-25 graduates now link to their own sites, under Games, Learning and Architecture.
- The root `index.html` lists nursery projects in its Nursery section. Add a tile when a project gets a page.
- This repo is public. Keep private data out of every project. See `CLAUDE.md`.
- When new projects are added, add an entry here describing their intent and location.
