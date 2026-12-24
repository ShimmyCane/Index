# Drawing on Vellum

**Track:** B. Studio design, iPad and Apple Pencil first (paper and ink)
**Purpose:** A test bench for inventing together: you draw and talk on numbered sheets, an AI proposes the 3-D model, you accept what is right.
**Status:** test build v1.7.0 (2026-12-24). Database **applied** (Architecture project).
**Brief:** `vision.md` (your words). **Latest round:** `convo/convo v1.0.md` (CAD tools, lenses, the shield, tutorial, keyboard shortcuts); before it `convo/convo v0.9.md` (stacks, underlays, rescale). **History:** `version log.md`.

## Try it

1. Open the page. A new invention has one blank sheet, **A**, and a 3-D view.
Not sure what a button does? **⚙️ → ⓘ Tutorial mode**. On a keyboard, **?** lists the shortcuts.

2. Draw with the Pencil. Press **🎙 Talk** and say what it is: *"this is a plan"*, *"this is an elevation"*, *"sheet B is a side view"*. Typing in the box or picking from the list does the same.
3. **＋ Sheet** adds the next number. Draw and name more sheets.
4. **1 · Copy for AI**, paste into a Claude chat, copy the JSON it sends back.
5. **2 · Paste the reply**, **3 · Show as proposals**. Proposed parts show in their own colours (**Show proposals in red** marks them). **Accept**, **Refine** or **Keep as sketch**.
6. Draw on the next round of sheets, or change one, and go again.

Signed in (⚙️), steps 4 and 5 can instead be **Send to the database**, then ask Claude to "build my Vellum sheets", then **⟳ Refresh** (`AI_BUILD.md`).

## Projects

The header picks the project; **🗂️ Projects** names, renames and adds them. Each is a `vl_boards` and `vl_models` row with the same id. Signed in, projects kept on the device are saved and the database's projects are listed; one not on this device is read from the database. A project can be archived (restorable) or deleted.

## The roll

Any number of sheets and 3-D views. Drag a sheet by its title; they may overlap, and a tap brings one forward. ▾ folds a sheet to its name (a folded sheet is not painted or loaded). ◑ makes it see-through, like trace over the sheet below. **📚 Sheets** lists them all, indented the way they stack (a sheet sits under what it lies on, else under the number above it, A1.2 under A1, else under the sheet its bubble is on; `V.numbers.tree`), with Fold others, Unfold all, Stagger and Spread. Order, fold, see-through and view angle are kept in `sheet.rect`.

**Lay over** puts any sheet on any other at the same scale with the same origin, locked together (`rect.on`); **Lift off** separates them. **⧉ Live copy** makes a sheet that shows another as it is drawn (`rect.ref`), to lay under others while you keep working on the original.

**⤢** (upper right of the sheet in use) maximizes it, with everything laid over it, up to 24 times the whole-sheet size; ✕ Close or Escape returns to the same board view (`js/max.js`).

**Archive** hides and can be restored. **Delete** asks first, then clears the drawing, words and recordings for good; the model's operation log stays.

## The table and the tools

- **The table** has edges that grow when a sheet nears them and draw back after. The surface is a setting (`prefs.table`). **Fit** shows the sheets; pressed again, the whole table. While the view is still, the table is one kept picture (`V.table.draw`), so drawing stays quick on a sharp screen.
- **Tools** lie on it: tap one to pick it up, tap its place to put it back. 🧰 opens the chest. The bar is Pencil, Move, Erase, Talk, Undo, Fit and 🧰 Tools, which shows the chest tool in your hand. Insert and Redo are in the chest. Your own buttons (`prefs.mine`), up to ten, show in full screen only (keys 1 to 9, then 0).
- A line remembers its tool (`stroke.tool`; none = the red pencil). The triangle and the French curve draw with the pen last held. A cut line's first piece keeps its id.
- **The erasing shield** (`js/shield.js`) is not held: picking it lays a steel plate with openings on the sheet in use (again: takes it off). Drag the metal, ↻ turns, ◢ sizes, ✕ removes. While it lies there, Erase rubs out only what is under both the eraser and an opening. The Apple Pencil rubs straight across the metal; a finger or mouse moves the plate. It is kept in the sheet's own shares and is not saved.

## Tutorial mode and keyboard shortcuts

- **ⓘ Tutorial mode** (`js/help.js`, ⚙️): an ⓘ on each button and menu that is showing; a tap explains it and presses nothing. `TIPS` is the whole list: **a new button gets a line there**.
- **⌨️ Keyboard shortcuts** (`js/keys.js`, ⚙️ or **?**): tap a command, press its key. A key belongs to one command; a profile keeps only what differs from the standard keys, so a new command arrives with its key. **A new command gets a line in `GROUPS` and a case in `command()` in `app.js`.**
- Profiles are kept on the device (`prefs.keys`). **Save to database** puts one in `vl_key_profiles`; the newest one ticked for new devices is what a device takes on its first signed-in load, if it has not changed any keys itself. After that it keeps its own; **Get from database** fetches on request.
- Esc, the arrows, Delete, Ctrl+D and Ctrl+G on picked lines, and copy and paste are fixed.
- **↶ Undo** takes back the last change of any kind on the sheet in use (add, rub out, move, restyle, paste); **Redo** puts it back.

## CAD tools

🧰 → **CAD**: Select, Colour pen, Text, Dimension, Hatch, Lens. Rules in `js/cad.js` (pure), the bar and the handling in `js/cadui.js`. All of it is in the sheet's `strokes`, so it saves, syncs and undoes like any line. A newer field is only added:

| Stroke | Extra fields | What |
|---|---|---|
| `tool: 'cpen'` | `c` colour, `weight` `w1` to `w4` | A coloured line |
| `tool: 'note'` | `text`, `h`, `box`, `c`; `pts` tip and words | Words with an arrow |
| `tool: 'dim'` | `mode` `ortho`, `aligned`, `angular`; `orient`, `h`, `c` | A dimension |
| `tool: 'hatch'` | `pattern`, `h`, `c`, `bare`; `pts` the area | A material fill |
| any | `g` | Group |

Words, dimensions and hatches are read by the AI as `annotations`, not as lines; the rain, sag and animation readers skip them. V0.12 and older pages draw them as plain red lines.

## Lenses (a detail inside its bubble)

A detail sheet keeps its bubbles in `rect.lenses`: `[{on, u, v, rx, ry, fit}]`, the bubble in the inches of the sheet `on`. `fit: false` means the detail is drawn in place (same inches), so it shows where it lies; `fit: true` scales it into the bubble. Rules in `js/lens.js`.

- It shows when the bubble is at least 80 px across, fully from 130 px, over the section's lines (which stay very faint). Up to three deep.
- **Lens** tool: tap in a bubble (the hand-drawn loop, or closed lines) or drag from the middle. **Link**, or **＋ New detail sheet** (numbered under the section, its paper the bubble). On a linked bubble: **Open, Stack, Unlink**. A double tap with the hand opens it.
- A number stack takes the details linked to its sheets, whatever their numbers.
- A rescale, a new origin or a move of the model under the section keeps the bubble, and a detail drawn in place, with its lines.
- Under an open lens the eraser does nothing, and a line drawn there brings a message.

## Print sets (a PDF on the table)

**📑 Import PDF** (Sheet panel, 🖼️ Insert, or drop the file on the table) makes solid stacks. A PDF over 10 pages becomes stacks of 10. Flip with ◀ ▶, the slider or PageUp and PageDown. Drawing on a page lays trace over it; that trace shows only with its page.

- **✂ Snip:** drag a box around a detail and it goes on the table on its own, as sharp as the page was kept. A red dashed box on the page shows where it came from. Stay snipping for more, then **Done**.
- **⧉ Pull page** puts a copy of the whole page on a sheet of its own, under your lines.
- **Scale list:** how long a line on that page really is. Lines already traced stay where they are.

| What | Where |
|---|---|
| A stack | `rect.set = { name, at, pages: [{ id, w, h, k }] }` on a `sketch` sheet. `w`, `h` are paper inches; `k` is model inches per paper inch |
| A snip | A one-page set, plus `rect.snip = { from, leaf, box }` (the box is in parts of the page) |
| A page | Three JPEGs: `pic:<id>-t` (320 px long side), `pic:<id>-s` (1200 px), `pic:<id>` (up to 4500 px, at most 200 dpi); on the device and in the private bucket at `<sheet>/<id>` |
| A trace | An ordinary sheet with `rect.on` = the set and `rect.leaf` = the page, numbered C1, C2… after set C |

**Staying quick:** each picture is drawn from the smallest of the three that is sharp enough on screen. Two are read at a time, newest first; the longest unused are dropped past about 200 MB; prints keep no canvas of their own; and on a table of over 60 sheets, canvases out of view are dropped. The PDF is read in pieces and not kept. Prints and the marks on them are not sent to the AI to be built. pdf.js (`vendor/pdfjs/`) is loaded only on import, with `isEvalSupported: false`. Fonts a PDF does not carry may print wrongly. V0.12 shows a set as an empty sketch with every trace stacked on it. Rules and page code: `js/prints.js`.

## The two sides of a sheet, and its past

| In `sheet.rect` | What | Rule |
|---|---|---|
| `paper` | `mylar` or `trace`; none = vellum | Changes the look only |
| `wear` | `e` rubbed out, `m` moved, `g` ghosts of lines | Grows with real use; the brush clears `g` |
| `back` | Shading: colour, width, points in inches, as seen from the front | Never among the strokes, never sent to the AI |
| `test` | On a test film only: `rain` or `sag`, its settings and result | The film is a `sketch` sheet laid on the drawing (`rect.on`), without a letter |
| `type` | `section`, `detail` or `rcp` | A tag: drawn and built as a front elevation, a sketch and a plan. Never in the title |
| `tier` | Place in a number stack, after a drag | Cleared by **By number** and by renumbering |
| `ref` | A live copy: the id of the sheet it shows | Shows that sheet's lines, pictures and shading, plus its own |
| `lenses` | The bubbles this detail shows in: `on`, `u`, `v`, `rx`, `ry`, `fit` | See **Lenses** |
| `scaled` | How far it has been rescaled, percent | Shown in the Sheet panel |

⚙️ → **Shade the back** turns a sheet over (shading only on the back); a ⇋ button on it turns it back. ☰ lifts a stack apart to choose a layer. When a sheet's origin moves, `V.marks.follow` moves pictures, shading, ghosts and the Keep dry mark with the lines.

## Sheet numbers and stacks

A sheet's number is kept in `letter`: one or two capitals, then figures with dots (`A`, `A1`, `A1.2`). It is edited in the Sheet panel and is unique in a project; the sheet keeps its id. V0.12 does not understand figured numbers: look at renumbered sheets there, but add new ones here (a sheet added there could, with numbers like `A0.1`, take another sheet's id). `js/numbers.js` sorts them, finds a stack and reads "show me the A1 stack". A stack is every sheet under a number (`A1` takes `A1`, `A1.0`, `A1.1`, not `A10`). It is shown lifted: sheets of one elevation (same first figure, or laid on one another) stand close and see through; the next elevation stands further off. Drag one up or down to reorder.

**Rescale:** measure with the scale, tap ⇲, type what the length should be. Strokes, pictures, shading, the window and any live copies are multiplied, for the sheet, what lies with it and, if ticked, the rest of its elevation. Parts already built keep their size.

**Kept measurements** are strokes with `tool: 'scale'` and two points, painted as a dimension. They are not sent to the AI and not read by the sag test.

## Tests on a drawing

- Both are started from **⚙️ → The sheet in use**.
- One film per stack. Touches pass through it to the drawing, and a changed drawing starts the test again. It goes when its drawing goes.
- **Rain** (`js/rain.js`): the lines become a grid of solid cells; drops fall, run, drip and pool. Small gaps count as holes for water but not when telling the dry side from the wet. The slant wanders and gusts come at uneven times. Left out: suction, materials, sealant.
- **Sag** (`js/sag.js`): a strip 0.5" wide, held at both ends or one, under its own weight and a load, by the usual beam formula. Low and high stiffness give two answers. No trusted figure (museum board, foam board) means no answer. Sources: `research/05_materials/`.

## The one rule that makes two-way work

| Content | Examples | Rule |
|---|---|---|
| **Model** | parts: boards, rods, wheels | The source of truth, kept as a list of operations |
| **Derived** | plan, elevations, 3-D view, previews | Computed from the model. Never edited by hand. Plans and elevations show it only when 🧊 is on |
| **Authored** | strokes, words, notes | Saved on the sheet. Never changes the model by itself |

```
 strokes + words ─► AI ─► proposed operations ─► Accept · Refine · Keep as sketch
                                                      │ accept
                                                      ▼
                                                operation log ─► model
                                                      │
                  plan · elevations · 3-D view ◄──────┘ (redrawn)
```

## Sheets

- Letters A to Z, then A1 to Z1. The letter is the sheet's name in speech, in the JSON and in the database.
- Kinds: **not defined yet**, **plan**, **front elevation**, **side elevation**, **sketch**. The 3-D view is a sheet without a letter.
- Words that define a sheet (`readDefinition` in `js/ink.js`): "this is / here is / it is / sheet B is" + plan, elevation, front or side view, sketch or section; or the phrase alone ("Front elevation."). "The plan is to add a perch" defines nothing. The latest definition wins. "Elevation" alone means front. A section is kept as a sketch.
- Defining a sheet moves its origin (the ground near the bottom of an elevation, the middle of a plan) and leaves the drawing where it is on the paper.
- **Name** renames a sheet or a 3-D view (`rect.named`); what it is stays beside the name, and the AI receives both.
- **Grid** sets one square, 1" to 100' or a custom size (`rect.grid`). The drawing keeps its inches; the sheet zooms only if the squares would not show.

| Sheet | Across | Up | Looks toward |
|---|---|---|---|
| Front elevation | +X | +Z | +Y |
| Side elevation | +Y | +Z | −X |
| Plan | +X | +Y | −Z |

Inches, Z up. `toSheet` and `toModel` in `js/derive.js` are the only conversions.

## The model

A part is one of: **box** (board), **rod**, **disc** (wheel), **ring** (rim), **cone**, **ball**, in ten colours. Operations are `add`, `modify`, `delete`; the model is the log replayed. A revision is one accept; undo steps back one. The check refuses a part with bad sizes, and the database checker warns when nothing holds a part up.

Flat views are the outline of each part, nearest last, with overall width and height. Hidden lines are not drawn.

### Cuts, sections and view depth

`rect.cut = { pos, depth, flip }`, all optional, on a plan, an elevation or a 3-D view. Model inches.

| Field | Plan | Elevation or section | 3-D view |
|---|---|---|---|
| `pos` | Cut height above ground | Where the plane is (north or east of the origin) | Everything above is hidden |
| `depth` | How far down is still seen | How far past the plane (no plane: from the nearest thing above ground) | not used |
| `flip` | not used | Look south or east, mirrored | not used |

What the plane goes through is drawn darker with a heavy line (`shapesFor` in `js/derive.js`). Each part is convex, and a ring is cut as 32 short pieces. In 3-D the insides are painted dark, so a solid looks filled. A live copy keeps its own cut. The AI's package carries `cut`, and reads strokes against what the sheet shows. V0.12 ignores `cut` and shows the whole model.

### Versions

A version is a revision of the operation log, so nothing is copied and older versions are always there. Each 3-D view shows the latest, or steps back and forward with ◀ ▶. 📌 pins it to a version: it becomes a still picture until **Turn**. The **3-D versions** panel lists the last 5 changes, with Show all. The pin is kept in `sheet.rect` (`ver`, `pin`). A pin follows the version number, so after Undo last accept and a new accept the same number can show different parts. Sheets, operations and notes are read 1000 rows at a time (`js/versions.js`, `js/cloud.js`).

### Handling a 3-D view
Drag turns it. Two fingers slide and pinch; on a desktop Shift, the middle or the right button slides, and Ctrl or the wheel zooms (after Make 3D's viewer). ⌖ goes back to the middle. The angle and slide are kept in `rect.cam`. ⤓ saves the version shown as **DXF** (3-D faces, a layer for each part name, inches), **GLB** (glTF 2.0, metres, y up, with colours) or **JSON** (the parts) (`js/export3d.js`).

### Animation
🎬 on a 3-D view plays in that view's own frame. The panel (`.animPanel`, one for each) is put over the frame on every paint, as the live 3-D view is, so it moves and scales with the board. Its controls show only while the view is in use; otherwise the touch goes to the board. If a sheet lies over the view, the board paints the animation under it. Off the screen it waits. ⤢ on the view shows it full screen with every control; Close goes back, still playing. Up to three views play at once, each on its own track; a fourth is refused until one is ended.

**Skating track** is a plan with a mark: `kind` stays `top` and `rect.track` is true (kept as false when undone). Only these sheets are offered as paths, after the built-in figure 8. A 3-D view keeps its choice in `rect.path`. A track is not part of the model, so it is not sent to the AI. The lap time and the pushes follow the track's length; a drawing under 300" across is enlarged.

### Panels as viewports
- **◢** (lower right of the panel in use) stretches it (`rect.w`, `rect.h`; 640 by 460 if absent). A drawing keeps its scale: a bigger frame shows more.
- **✥** moves the drawing inside its frame, like a viewport in CAD: drag to place, pinch or scroll to zoom, ⌖ Centre to refit. With a mouse, Shift-drag and Shift-scroll do it directly. The model and the strokes move together, and so does a whole stack, so a tracing stays on what it traces. `rect.hand` marks a window placed by hand, which is not refitted when the model grows (`js/frame.js`).
- **🧊** shows the model under a plan or an elevation (`rect.model`). It is off until asked for, except in the two examples. In ✥, **Model only** moves the model under the lines: the lines stay on the screen and take the inches of the model now under them, so what the AI reads stays true.
- **◑** sets the opacity (`rect.fade`, `rect.see`). **🔓** appears when the sheet in use lies over another, and locks it there. A 3-D view can be laid over a drawing, or a drawing over it; the Pencil draws through it. A 3-D view keeps its own perspective, so it lines up by eye, not by inches.

### Pictures on a sheet
**🖼️ Insert** (or paste, or drop a file on a sheet) puts a picture on the sheet in use, under the lines, so you can trace it. **Insert → Underlay** (or **Underlay** on a picked picture) puts it on a sheet of its own instead, with the sheet in use laid over it.

| What | From | Kept as |
|---|---|---|
| **Photo or snip** | Ctrl+V or Cmd+V on a PC; the photo library or camera on a phone or iPad | JPEG or PNG, at most 2000 px a side. Location data in the photo is dropped |
| **Sketch detail** | Your saved sketches (`sketch_details`, read only, signed in) at true size, or pictures from the public Detail Library site | Its lines, so it stays sharp |
| **Splat** | `splats/list.js` in this repo, a file on the device, or an https link | One still picture from the angle you choose. **Turn** opens the splat again |

Tap a picture with **Move** to pick it: drag, ◢ to resize, type its width, set opacity, order, Remove. A detail keeps its true size. **Done** goes back to drawing. The list is `rect.pics`; files are `pic:<id>` on the device and `<sheet>/<id>` in the private bucket, so no database change was needed. A splat's own file stays on the device it came from.

### Notes
The notes list is in ⚙️ settings, under the note box, with the done ones behind a tick box. The side panels hold the sheets and the views only.

### Saving
Every change is kept on the device within a second. The database gets it three seconds after a pause, never later than a minute after the first unsaved change, and is checked every minute while the page is in use (`js/autosave.js`). The light: green **AUTOSAVE ON**; yellow **LOCAL ONLY** (not signed in, offline, or a save failed); red **ISSUES** (this device cannot keep a copy, or the project is heavy: over 60,000 points on a sheet, 400,000 in all, or 1,500 parts). Tap it for the reason.

## Low resolution until you zoom in

| On screen | Shown |
|---|---|
| Under 240 px wide | A stored 256 px picture |
| Up to 70% of the board width | A stored 1200 px picture |
| Wider, or the sheet in use | Real lines, or live 3-D (one at a time) |

A picture made from an older model says "updating…". A sheet drawn on an older revision says so.

## What the AI receives

For each sheet with something on it: letter, what it is and how you said it, what that view shows, the note, each sentence with the strokes drawn within 5 seconds of it, and each stroke read as a line, circle, box or freehand with sizes in inches and the parts it touches. Once, for the board: the parts so far. It reads words, not sound.

## V0.12

⚙️ → **Open V0.12** opens `v0.12/`, a full copy of build 0.12.0 on the same saved projects. So a newer build may **add** fields to a sheet, and never rename, remove or give a new meaning to one V0.12 uses. V0.12 does not show pictures, but keeps them. A sheet with pictures that is deleted in V0.12 leaves its picture files in the private bucket.

## V1.7.0 and the 2.1.0 rewrite

`v1.7.0/` is a complete copy of build 1.7.0 with its own `vendor/` and `splats/`, on the same saved projects, so the "only add fields" rule covers it too. ⚙️ does not link to it yet; 2.1.0 will. The rewrite is planned in `rewrite/`; nothing is built until the owner has answered `rewrite/review.html`.

## Ideas and research

`ideas/index.html` holds twelve working sketches (table, sheets, overlays, the back of a sheet, tools, toolchest, and tests for rain, gravity, materials, wind and earthquake). Picked and built in 1.1.0: 1 to 8 and 10. Not wanted: 9, will it tip. Later: 11, wind; 12, earthquake, with the 3-D model on a shake table. `research/README.md` is the index to the notes behind them.

## Database (applied 2026-12-22)

Architecture project, owner only through `public.platform_is_owner()`, `anon` revoked, the operation log cannot be deleted by the app. `vl_boards`, `vl_models`, `vl_sheets`, `vl_ops`, `vl_notes`, `vl_key_profiles` (added 2026-12-23) and a private bucket `vl-media`. See `database.json` and `supabase/`. The page saves to the device first; offline or signed out is not an error.

## Files

| Path | What |
|---|---|
| `index.html`, `css/vellum.css` | The page |
| `js/model.js` | Parts, operations, the two examples |
| `js/derive.js`, `js/paint.js`, `js/view3d.js` | Flat views, painting, the 3-D view (three.js r160 in `vendor/`) |
| `js/ink.js` | Numbers, spoken definitions, reading strokes, the package, checking a reply |
| `js/voice.js`, `js/store.js`, `js/cloud.js`, `js/app.js` | Recording, device storage, database, the page's behaviour |
| `js/projects.js`, `js/board.js`, `js/overlay.js`, `js/remove.js` | Projects; the roll of sheets; layers; archive and delete |
| `js/frame.js`, `js/autosave.js`, `js/export3d.js` | Panel size, window and opacity; the save light and timing; DXF, GLB and JSON files |
| `js/versions.js`, `js/max.js` | Versions and pins on the 3-D views, the notes list; maximize |
| `js/anim.js`, `js/anim_modes.js` | The animation in a 3-D view: skating on a track; birds and pedals |
| `js/tools.js`, `js/marks.js`, `js/look.js` | What each tool does; a sheet's back and wear; how paper looks |
| `js/table.js`, `js/chest.js`, `css/table.css` | The table and what lies on it; the toolchest and your own buttons (five, ten in full screen) |
| `js/layers.js` | Flip, shade, lift; number stacks and dragging in them |
| `js/numbers.js` | Sheet numbers and number stacks (pure) |
| `js/cad.js`, `js/cadui.js` | CAD rules (pure); the CAD bar and handling |
| `tools/cmu_wall.js`, `tools/stud_wall.js` | A CMU or wood stud wall as operations, with openings |
| `tools/look.js`, `tools/test_all.sh`, `tools/bump_version.js` | Pictures of a model; every test; the before-merge steps |
| `research/`, `planning/` | Notes on construction; planning folders for wood and CMU |
| `js/prints.js`, `vendor/pdfjs/` | PDF print sets: import, flip, trace, snip, pull a page |
| `js/lens.js` | Where a detail shows in its bubble (pure) |
| `js/shield.js` | The erasing shield on a sheet |
| `js/help.js`, `css/help.css` | Tutorial mode and every ⓘ's words |
| `js/keys.js`, `css/keys.css` | Keyboard shortcuts, their panel and profiles |
| `js/rain.js`, `js/sag.js`, `js/bench.js` | The two tests, and the film that shows them |
| `js/insert.js`, `js/detail.js`, `js/splat.js` (and their `css/`) | Pictures on a sheet; the sketch library and its painter (from Quick Detail); the splat viewer (Spark in `vendor/spark/`, loaded only when used) |
| `splats/` | The splat list, how to add one, and a made-up sample |
| `v1.7.0/`, `rewrite/` | The frozen 1.7.0; the documents for 2.1.0 |
| `v0.12/`, `ideas/`, `research/` | The first version; sketches to pick from; notes |
| `tools/check_ops.js`, `AI_BUILD.md` | How a Claude session writes proposals |
| `tests/test_*.js`, `tests/smoke*.js` | Logic tests (Node) and browser checks (Playwright). `tests/page.js` is shared by the newer ones |

## Tests and limits

- [x] Logic tests (`tests/test_*.js`).
- [x] Browser checks (`tests/smoke*.js`) at laptop, iPad and phone sizes with pen and touch events, stand-ins for speech and the database, no errors. 70 sheets paint in about 1 ms of script headless. A line of 40 points on a sharp screen takes as long as in V0.12.
- [x] The security test passed on the live database, rolled back, before each script was applied.
- [ ] A real keyboard on the laptop and iPad; a real sign-in for the shortcut profiles.
- [ ] A real iPad and Apple Pencil. [ ] Live speech recognition. [ ] A real sign-in and database.

## Superseded

- The architecture direction: walls, openings, one room, sections (build 0.1.0, commit `2d67e1d`).
- Plain rules reading strokes, with AI later. Claude reads the sheets and proposes.
- Mouse first; previews bucket `vl-previews`.

## Later

Hidden lines; a cut line drawn on the plan to place a section; curves and bends; moving a part with the Pencil; options (A, B, C of a design); STL export.

- **Viewport into another project:** open another project from a sheet, pick a sheet, then bind it (a copy) or keep it linked (an X-ref). Lets detail projects of their own (for example CMU parapet iterations), a development sheet of loose details and block underlays be picked from.

## Lessons to apply

| Id | Lesson | Here |
|---|---|---|
| D3 | Plan and elevations first, in 2-D | Flat views are tested against the parts |
| D5 | Check scale against real sizes | The feeder is 23" tall, the bike 4' |
| D13 | Things meet the floor | The floating-part warning |
| T10 | Pen input is intent, not a trace | Strokes are read, then proposed, never applied |
| P14 | Pointer events, not HTML5 drag | Board, sheets and drawing |
| H2 | Offline-first | Device first, then cloud |
| H6 | Classic scripts for `file://` | No ES modules |
| A10 | Build number on every script link | `?b=` and shown on screen |
| T3 | Zero JavaScript errors, assert the numbers | Browser check counts parts and sizes |
| S1, S3, S4, S5, S9, S11 | Live schema, RLS in the same step, revoke anon, no emails, rolled-back test, prefixes | The database step |
| W2, W12 | Verify on the real thing; keep the seed small | Say what was not checked |
