# Research: making the table real

Gathered 2026-12-22 by Haiku agents, one topic each; the worked numbers were computed again by a second script and agree. Read a folder's `notes.md` for the detail, its sources and its "not confirmed" list.

| Folder | What it answers | Test it could become |
|---|---|---|
| `01_gravity/` | Tipping, load paths, beam sag, bearing, buckling | Will it tip? Where does the load go? How far does it sag? |
| `02_water/` | The six ways water gets into a wall, drips, slopes, dew point | Rain on a detail; where does the wall reach the dew point? |
| `03_wind/` | Pressure and suction, corners, vortex shedding | Wind around a plan or section |
| `04_seismic/` | A building's own rhythm, soft storeys, bracing, isolators | Shake a frame, or the 3-D model |
| `05_materials/` | Weight, stiffness, movement, hatches; `materials.json` holds 19 materials | A part's colour becomes a real material |
| `06_hand_drafting/` | Vellum, Mylar, trace, pin bars, leads, erasing, the back of the sheet | The table, the sheets and the toolchest |
| `07_wood_construction/` | Lumber sizes, framing, sheets, layers, what a cut shows (2026-12-24) | `tools/stud_wall.js`; planning in `../planning/wood/` |
| `08_cmu_construction/` | Block sizes, coursing, lintels, joints, moisture, what a cut shows (2026-12-24) | `tools/cmu_wall.js`; planning in `../planning/cmu/` |

Working sketches of all of these: `../ideas/index.html`.

## The suggestion: a test is an overlay

1. Draw the detail as now.
2. Flip the sheet and shade the back. The colour says what each part is made of, and shows softly through the front.
3. Lay a Rain, Wind, Shake or Load sheet over it. It reads the lines and materials under it.
4. The result is drawn in red on the test sheet, and kept with the version that was tested.

Why this way: it uses what the app already has (overlays, locking, versions), nothing is typed into a form, and an old result still sits over the drawing it belongs to.

## Know before building

- **It teaches, it does not certify.** Every test page says what it leaves out. None of it replaces an engineer or a code check.
- **Almost every source was seen only as a search result,** because this environment could not open the pages. They are marked "search result only". Open them before a number is used for more than a sketch.
- **Not confirmed:** sizes for drips, sill slopes and flashing; values for plywood, concrete, brick, gypsum board, mineral wool, EPDM, museum board and foam core (empty in `materials.json`, never guessed); the yield strength of steel; shading the back of vellum to show a cut wall as a documented practice.
- **Earthquake records are not bundled.** Their terms do not allow passing them on, or need a login. The sketch uses a made-up shake.
- **Code tables (ASCE 7 and others) are not copied here.** They are under copyright.
