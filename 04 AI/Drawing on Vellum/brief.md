# Drawing on Vellum: AI brief

**Started:** 2026-12-22. **Status:** 2.1.0, a blank-page rewrite (1.7.0 kept as V1.7.0, 0.12.0 as V0.12). Database applied to the Architecture project.

## 2.1.0 (2026-12-24, convo v1.2): read this first
- **His picks:** from a blank page; plain JavaScript in layers; new tables; thin strip; tools down the side; one drawn icon set (his own much later); calmer table, or none; phone for look, flip, talk, note; shapes, snap, text, hatch control; CAD export; Find; cut drawn on the plan; a window into another project; PDFs from Dropbox, Drive, Box. Left behind: rain, sag, animation, splats.
- **His aim:** tighten the critical features so it works cleanly and other people can try it. Examples to show it off: `rewrite/show_off.md` (a list, nothing built).
- **Tracker:** Usage → Copy for Claude says what he uses. Ask for it before choosing what to build next.
- **Made by** four builders with strict file ownership in one folder, a lead and a checker. Contract: `rewrite/contract.md`.
- **1.7.0 and 2.1.0 do not share new work.** Everything below this section describes 1.7.0 or earlier, unless it is a decision of his.

## What it is
A test bench for inventing together. Numbered sheets (A, B, C…, or A1, A1.1), each defined by what the owner says ("this is a plan"). An AI proposes parts for one 3-D model; the owner accepts. Design and how to test: `03 Projects/Drawing on Vellum/schematic.md`.

## Decisions (owner, 2026-12-22)
- Objects in the database, free drawing on top; a stroke stays a sketch until recognised.
- iPad and Apple Pencil first. Plain HTML and JavaScript, Supabase.
- An AI builds the model in the background; a Refresh button brings it in.
- Small inventions, not architecture.
- A collaboration to test with, not the AI doing it all.
- Start clean: no existing drawings on the board.
- Each project saves to and loads from the database.
- A Miro-like endless roll: any number of sheets and views, overlaid, staggered or folded to their names.

## Status (0.12.0)
First real project: Rabbit Skates, six sheets, sent and saved from a signed-in device. Model v1 (first build) and v2 (one blade, floppy ears) are in the database. Three notes from the test were built: maximize, versions with pins and Refresh, a list of notes.

Nine more notes were built in 0.7.0: 3-D slide and zoom, opacity and lock, 3-D overlays, stretch, viewports, export, quick delete, the save light, sheet names, the model under a drawing only when asked for, grids up to 100'.

## Animation (0.12.0; the panel and the track list are superseded by 1.3.0, below)
🎬 (upper right of a 3-D view, or the view's bar) opens the animation panel. The model runs on a track: any version of the model, several at once (tick boxes; the latest starts on), two copies per version, one per foot, each a little behind the one before. The track starts on a built figure 8 (0.12.0): two equal lobes and two crossing tangent straights, the shape of sheet G. Sheet paths stay in the list. Sheet G holds two traces, one per skate, in separate pieces, so chaining its strokes into one lap does not work. The ice shows each blade's trace with gaps at the lifts. The two skates of one skater are side by side (3.2 units each side of the centre line); their pushes alternate. Each skate runs out to the side on the ice, then lifts its blade, swings through and comes down; the skater leans into each curve from the track's curvature. The track is smoothed over about 1/80 of its length, so pencil jitter and stroke joins do not kink it. Zoom is also on the panel (＋ and −). The strokes of a sheet are joined by nearest ends, so any gap between strokes is a straight cut.
Also in 0.10.0: 🔒 on the view's bar stops turning, zooming and moving; buttons on a sheet shrink as it is zoomed out and go under a quarter of the page width; the version log is in ⚙️ (read from `version log.md`).

## Pictures, V0.12 and the ideas page (1.1.0)
- **Insert** (🖼️): photos and snips, sketch details, splat stills. In `rect.pics`; no schema change. Built by three Haiku agents to one written contract, reviewed and joined by the main session.
- **V0.12** (`v0.12/`) shares the saved data. Only add fields to a sheet.
- **Ideas page** (`ideas/index.html`): twelve working sketches. Nothing is in the app until he picks. Suggested order: table, sheets, toolchest; then the back of the sheet and rain; wind and earthquake later.
- **Tests as overlays:** shade the back to say what a part is made of, lay a Rain, Wind, Shake or Load sheet over it, results in red.
- The splat repos hold viewers but no splat files; the sample is made up. Real captures of rooms or people never go in this public repo.

## His picks, built (1.1.0, convo v0.7)
- **Built:** the table (surface in ⚙️), sheets that age by real use, lift a stack, flip and shade the back (**shading only**, so lines cannot be harmed), working tools, toolchest with **5** own buttons, tests as a film over the drawing, rain on anything drawn (random, gusts), sag for **model making**.
- **No:** will it tip. **Later:** wind around a plan; earthquake with his **3-D model on a shake table**.
- The back does not set a material, so the tests do not read it.
- No schema change: everything is in `rect` or `stroke.tool`. V0.12 opens such sheets and keeps the fields.

## Waiting on the owner
Convo v0.9: which CAD tools first; where a paste lands; whether "no limit on layers" meant something else. Convo v0.8: should sheet G be a track. Convo v0.7: how worn a new sheet should look; museum and foam board; what comes next. Convo v0.5 (does a 3-D overlay need to match in inches; is 60,000 points the right place for ISSUES). Convo v0.4 (is the zigzag the V or W he meant; a pin after an undo; notes per project). Still open from v0.2: letters and sheet words.

## Stacks, underlays, rescale, tools (1.4.0, convo v0.9)
- **His words:** keep it simple; the kind of drawing is helpful but stays off the title. Numbers organise the sheets into vertical stacks ("show me the A stack").
- **Built:** three animations at once; ⋯ More (Redo, every tool); ✓ keeps a measurement; `js/numbers.js`; drag to reorder; rescale (⇲); live copy; picture underlay; ten own tools in full screen; `rect.type`, `tier`, `ref`, `scaled`. No schema change.
- **Proposed, waiting for a yes:** a CAD tool shelf from Quick Detail in three steps (select and copy and group; colours and weights; text, dimensions, hatches). No scene history, no animation. He wants to talk about the tool set before more is built.
- **Future, logged only:** a viewport into another project: pick a sheet, then bind it (a copy) or keep it linked (X-ref). With it, detail projects with many iterations (CMU parapet), a development sheet of loose details, block underlays.

## When asked to build
Read `03 Projects/Drawing on Vellum/AI_BUILD.md`. A pasted Copy for AI block needs only a JSON reply.

## Sources read
- Quick Detail at `9322299` and Make 3D at `20008e2`, read only. Vellum has its own small model (parts) and views; `js/detail.js` paints Quick Detail's sketches after its renderer. three.js r160 vendored.
- Shimmy-Splat-Scan at `88ceb3d` (Spark bundle), Mind Palace, Generate Clouds and Detail Library, read only.

## Lessons to apply
D3, D5, D13, T10, P14, H2, H6, A10, T3, S1, S3, S4, S5, S9, S11, W2, W12. How each applies: the table at the end of the schematic.

## What 🎬 does by model (1.2.0)
`js/anim_modes.js` picks from the part names. Perch or feeder: birds (one flies in and pecks up seed, a second joins, both leave together), front elevation. Cranks or pedals: pedals turn level, flywheel and chain wheel spin, side elevation. Anything else: skating, now on a figure 8 about 27 feet long, with the free skate swept back and lifted 14 in, 8 strokes a lap, 18 s a lap, and ◎ Follow. The owner's words were "10 large" (dictated): the size is our reading, not confirmed.
Known on main before 1.2.0: `tests/smoke.js` fails its Copy-for-AI check; `tests/smoke_detail.js` needs a checkout of another repo.

## Animation on the board, and track sheets (1.3.0)
- **His words:** quick animations in the same panel, full screen only when he selects it. Offering every drawing as a path was "nonsensical"; he wants special boards. This replaces "sheet paths stay in the list" (0.12.0).
- **How:** `placeAnim` in `js/app.js` says where on every paint; `js/anim.js` has two forms, `quick` and `full`. `rect.track` marks a track, `rect.path` is a view's choice.
- **Three figures** (Serpentine, Clover, Rosette) were added straight to his project in the database on 2026-12-23, letters M, N and O. He reviews drawings there, without a merge. Code still needs a merge.
- Examples start at version 0, so `animData` counts from 0. Before 1.3.0 they played the sample skate.

## CAD tools and lenses (1.5.0, 2026-12-23)
- Asked for: the CAD tool set (select, group, copy and paste, colours, weights, words, dimensions, hatches), without history or animation. In 🧰 → CAD; `js/cad.js`, `js/cadui.js`.
- Asked for: detail sheets that show inside a section's call-out bubbles when zoomed in, linked and stacked. **Lens**; `js/lens.js`, `rect.lenses`. He draws a detail in place (same inches) on a small sheet, so in place is the main case.
- Open: where a line drawn inside an open lens should go (convo v1.0).

## Shorter bar, shield, tutorial, shortcuts (1.5.0, same day)
- **His words:** only pencil, move, erase, talk, back and fit on the bar, everything else in the toolbox; the shield should be an object he lays down and rotates; rain, sag and shade-the-back only in settings; an ⓘ tutorial mode "so I can be reminded what each does"; the 3-D model's list is "3-D versions"; the sheet list indented as things stack; a panel to set keyboard shortcuts, saved as profiles.
- **Database edits need no approval** (said 2026-12-23). Still additive by habit, tested rolled back first, and said plainly afterwards.
- New: `js/shield.js`, `js/help.js` (every ⓘ's words; a new button needs a line), `js/keys.js` (every command; a new one needs a line and a case in `command()`), table `vl_key_profiles`.
- To check with him: the shield's meaning (openings only, as built).


## 1.6.0 (2026-12-24)
- Plan cuts, sections, view depth and a 3-D cut (`rect.cut`). Proposals show in solid colours unless ticked red.
- The owner wants scripts where possible, and construction folders for wood and CMU to fill in together: `research/07_*`, `research/08_*`, `planning/wood`, `planning/cmu`.
- Next to consider: placing a section by drawing its cut line on a plan.

## Missing commands, from a tracing test (2026-12-24)
The owner asked for a section detail to be traced from a picture underlay with the existing tools, and for missing commands to be named. Logged at their request; nothing is built.

| Missing | Stand-in used in the trace |
|---|---|
| Rectangle, circle, arc, polyline | Points written directly to the database: not repeatable by hand |
| Leader with a bend (shoulder), attached to its text | Separate lines with filled triangles; they do not move with the words |
| Multi-line text (the text box is one line) | One Text item per line, grouped by label |
| Text size, justification, underline | Size set in the data; underline drawn as a line |
| Hatch scale, angle, line weight | Scale set in the data; the line weight follows the scale |
| Section hatch for concrete block (`cmu` draws block coursing) | `rigid` |
| Loose-fill insulation and fine grout hatches | `concrete` dots, in two colours |
| Solid fill under a plain name | `steel` |
| `/` section hatch (only `\` at 45°) | Grouped single lines |
| Sentence case (all words show as capitals) | None |
| Text fonts and bold | None |
| Light tone fill (grey or tinted shading) | Left unfilled |
| A membrane drawn at its real thickness | Narrow solid hatches |
| Stone, gravel fill and concrete with aggregate | Small loops and triangles drawn one by one |

## 1.7.0 (2026-12-24)
- A PDF becomes a print set: solid pages, flipped as JPEGs, trace per page, pages pulled out as underlays. The owner wants the app to stay light.
- Added in the same version: PDFs over 10 pages split into stacks of 10; ✂ Snip lifts single details; three picture sizes keep a full table quick. Untried: a real 100 MB set on an iPad.

## 2.1.0 rewrite, planned (2026-12-24)
- 1.7.0 is archived complete in `v1.7.0/`. The next build is **2.1.0** (the owner's number).
- Documents in `rewrite/`: options page, user report, Gherkin, schematics, plan. **Waiting for pasted answers from `rewrite/review.html`**; then agents build. The live page stays 1.7.0 until the owner says to switch.
