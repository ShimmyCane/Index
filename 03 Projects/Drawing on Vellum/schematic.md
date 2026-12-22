# Drawing on Vellum

**Track:** B. Studio design (desktop first, paper and ink)
**Purpose:** An endless board where you draw on vellum over plans, sections and 3-D views, and the strokes you accept change one shared model.
**Status:** idea (started 2026-12-22; nothing built)
**Brief:** `vision.md` (your words). **Questions:** `convo/convo v0.1.md`. Choices below marked (proposed) wait for your answers.

## 1. The one rule that makes two-way work

| Content | Examples | Rule |
|---|---|---|
| **Model** | walls, openings, floors | The source of truth, kept as a list of operations |
| **Derived** | plan, elevation, section, 3-D view, previews | Computed from the model. Never edited by hand. Can always be rebuilt |
| **Authored** | vellum strokes, notes, free sketches | Saved on the sheet. Never changes the model by itself |

Model to drawing is automatic. Drawing to model reads only **new vellum strokes** and turns them into proposals. A drawing is never compared line by line and pushed back into the model.

```
 vellum strokes ─► interpreter ─► proposed operations ─► Accept · Refine · Keep as sketch
                                                              │ accept
                                                              ▼
                                                        operation log ─► model
                                                              │
                       plan · elevation · section · 3-D view ◄┘ (redrawn)
```

## 2. Board and sheets

The board is an endless surface you pan and zoom. Sheets are dropped onto it. Each sheet is saved on its own.

| Sheet kind | Shows |
|---|---|
| Plan, elevation, section | Derived linework from a model |
| View | A 3-D view: camera and revision |
| Sketch | A free drawing, linked to nothing |
| Reference | An existing Quick Detail drawing or Make 3D scene, read only (proposed) |

**Vellum** is an authored layer laid on a sheet. It has a position, a drawing plane, a scale, its strokes, and `made_at`, the model revision it was drawn on. If the model has moved on, it says so: "drawn on revision 12, model is at 15".

## 3. Low resolution until you zoom in

Picked by how wide the sheet is on screen. The numbers are starting values to tune.

| On screen | What is shown | What is loaded |
|---|---|---|
| Under 240 px | Title and thumbnail | A stored image about 256 px wide |
| 240 to 1000 px | Sheet picture | A stored image about 1600 px wide |
| Over 1000 px, or the sheet in use | Real lines, or live 3-D | The sheet's data |

Rules:
- A delay is fine. The small picture shows at once and sharpens when the next one arrives.
- **No unmarked old picture.** Each preview records the revision it came from. A stale one says "updating".
- One live 3-D viewer at a time (browsers limit them). Other 3-D sheets show stills.
- **Detail follows scale.** Far: massing and walls. Middle: openings, floors. Close: dimensions, notes, construction. Text that would be under about 6 px on screen is left out, and line weights stay readable.

## 4. Sheet coordinates and model coordinates

Quick Detail draws in inches with **y down**. Make 3D builds in inches with **Z up**. Every drawing sheet carries a frame (`origin`, `u`, `v`):

`model point = origin + x·u + y·v`

| Sheet | u | v |
|---|---|---|
| Plan | +X | −Y |
| Elevation looking +Y | +X | −Z |
| Elevation looking +X | −Y | −Z |

One tested function does this both ways. Nothing else converts coordinates.

## 5. Objects or geometry (proposed)

Your brief leans to "geometry first, objects later". My recommendation differs: **keep objects in the database, and keep the freedom in the strokes.**

- Geometry first needs a CAD kernel from day one, and a way to keep a face's identity after an edit, which is one of the hard problems in CAD.
- Two object types (wall, opening) are enough to prove the round trip.
- A stroke that isn't recognised stays a sketch. Nothing is lost, and a better interpreter can read it again later.
- A plain `solid` type can be added for shapes that are not architecture.

```json
{ "seq": 7, "op": "add_wall", "id": "wall-5", "start": [48, 0], "end": [48, 120],
  "height": 108, "thickness": 4.5, "source": "sheet-001", "status": "proposed" }
{ "seq": 8, "op": "add_opening", "id": "win-2", "wall": "wall-1", "offset": 48,
  "width": 36, "sill": 36, "head": 84, "status": "proposed" }
```

The objects are compiled into Make 3D boxes for the 3-D view. Identity lives in the object (`wall-5`), never in its boxes. **Checked 2026-12-22:** a wall with a window, written as four boxes, was accepted by Make 3D's `rules.js` and replayed by `geometry.js`, with the volume exact. Walls and openings need no booleans.

Revisions are positions in the operation log. An option (A, B, C) is a branch from one position.

## 6. Who reads the strokes (proposed)

First a small set of plain rules, testable and free:

| You draw on | Stroke | Proposal |
|---|---|---|
| Plan | A straight line, snapped to level or upright | Wall |
| Plan | A short mark along a wall | Door or window |
| Elevation | A box on a wall | Window, or door if it meets the floor |
| Anything | Anything else | Stays a sketch |

AI comes later as a second interpreter that writes the same operations, as a reply you paste in (`/ai-json-loop`). No AI key in the page. It proposes; only you accept.

## 7. What is reused

Read in both repos on 2026-12-22 (Quick Detail `9322299`, Make 3D `20008e2`). Copied into this project with the commit noted, not linked live (proposed).

| Need | From | Files | Note |
|---|---|---|---|
| Strokes, notes, dimensions, hatches | Quick Detail | `sketch/core.js`, `paint.js`, `annot.js`, `hatch.js`, `units.js` | `paint.js` draws at any view, so it can make the previews too |
| Reading a stroke | Quick Detail | `sketch/analyze.js` | Already tells a line from a closed shape |
| Branches of history | Quick Detail | `sketch/lanes.js` | Lane addresses such as `0.3B` for options |
| Model log and checks | Make 3D | `js/core/schema.js`, `geometry.js`, `rules.js` | Operations replay into the model |
| 3-D view | Make 3D | `js/viewer/viewer.js`, three.js r160 | Perspective only, so plans and elevations are derived in 2-D |
| DXF later | Index | `03 Projects/Drafting/` | Export for AutoCAD and Revit |

Not reused as they are: Quick Detail's app shell (`sketch/app/`, parts sharing one global scope), so Vellum has its own shell; Make 3D's `tools/drawings.js`, which is written around one living room.

## 8. Where this differs from the brief (proposed)

| Brief | Proposed | Why |
|---|---|---|
| React, TypeScript | Plain HTML and JavaScript, no build | Both repos are plain JavaScript; React would mean rewriting them |
| OpenCascade | Not yet | Walls and openings don't need it. Add it for curves, booleans or sections of any shape |
| JSON, then SQLite | On the device, then Supabase | Your drawings and scenes are already in Supabase |
| Vision AI from the start | Rules first | The round trip can be tested without it |

## 9. Database (planned, nothing created)

Architecture project, owner only through `public.platform_is_owner()`, `anon` revoked, registered in `table_index`. No `vl_` table existed on 2026-12-22. Details in `database.json`.

`vl_boards`, `vl_models`, `vl_sheets`, `vl_ops` (append-only), and a private bucket `vl-previews`.

The app saves to the device first and syncs when signed in. Offline is not an error.

## 10. First build: prove the round trip

One made-up room, 12 ft by 16 ft, on a small board: a plan, an elevation, a section, a 3-D view, and vellum.

1. Draw a wall on the plan. A ghost wall shows in 3-D and dashed on the plan.
2. Accept. The 3-D view and all drawings update.
3. Draw a window on the elevation. Accept.
4. Step back through revisions and compare.

It passes when:
- [ ] Plan, elevation, section and 3-D agree to the inch (Node test).
- [ ] Undo returns exactly the earlier model.
- [ ] A reload brings everything back.
- [ ] A stroke that isn't recognised changes nothing.
- [ ] Zoomed-out sheets show previews and sharpen when zoomed in.
- [ ] Walls meet the floor, with no gaps.
- [ ] No errors in a headless run at phone, tablet and laptop widths.

Not in it: cloud, AI, stairs, roofs, options, pen pressure.

## 11. After that

Cloud save and previews; options (branches); iPad pen; AI replies; more objects (floor, roof, stair); DXF export.

## Controls, palette, feedback

- Mouse or trackpad first: drag to pan, wheel to zoom, a draw tool for the vellum. Pen second, using Quick Detail's rule that the pen wins over fingers.
- Paper and ink, the Quick Detail look. Side panels for objects and layers, and for proposals.
- Feedback notes box in ⚙️ with the first build, tagged to a sheet.

## Lessons to apply

| Id | Lesson | Here |
|---|---|---|
| D3 | Plan and elevations first, in 2-D | Derived drawings are built and tested before the 3-D view |
| D5 | Check scale against real sizes | Test the room, wall and opening sizes |
| D13 | Walls meet the floor | A gap test in the compiler |
| D18 | Hash old increments before changing a generator | Old logs must compile to the same boxes |
| T10 | Pen input is intent, not a trace | Snap and clean strokes before proposing |
| P14 | Pointer events, not HTML5 drag | Board, sheets and drawing |
| H2 | Offline-first | Device first, then cloud |
| H6 | Classic scripts for `file://` | No ES modules |
| A10 | Build number on every script link | `?b=` and shown on screen |
| T3 | Zero JavaScript errors, assert the numbers | Smoke test counts walls and openings |
| S1, S3, S4, S5, S9, S11 | Live schema, RLS in the same step, revoke anon, no emails, rolled-back test, prefixes | The database step |
| W2, W12 | Verify on the real thing; keep the seed small | Say what was not checked; one room first |
