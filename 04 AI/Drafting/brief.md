# Drafting — AI brief

**Updated:** 2026-11-18
**Status:** MVP 0.2 (increment 2, 2026-11-18). Blocks, line types, hatch patterns, ortho dimensions and two viewers added on top of MVP 0.1 (see `convo/convo v0.4.md`). Earlier status: MVP 0.1 (increment 1). DXF writer (AC1027 default, AC1009 alternate), DXF reader, linter (validity and confidence), one page. Answers from Jimmy in `03 Projects/Drafting/convo/convo v0.2.md`.
**Track:** B. Studio design.

## Increment 1: what was built and checked

- Files: `js/primitives.js` (one list in real inches from Quick Detail items), `js/dxf_write.js`, `js/dxf_read.js`, `js/linter.js`, `js/pipeline.js`, `js/app.js`, `index.html`, `js/samples.js`, `samples/` (two synthetic details tagged `export`), `tests/test_dxf.js`.
- Checked: 12 Node tests pass (round trip with coordinates, HATCH and polyline output, R12 behaviour, linter warnings, refused non-finite coordinate, broken file, unknown entity, ezdxf audit). ezdxf (1.4.5, test-only) reports 0 errors and 0 fixes for both versions and both samples. Headless Chromium at iPad and phone widths: no JavaScript errors, no horizontal scroll, download works.
- Not checked: no AutoCAD or Revit open yet. Confidence was 90% on both samples, so the 80% viewer trigger did not fire on the samples; the test checks the rule, not a live case.
- Gaps after increment 2: aligned and angular dimensions not exported; the pattern library has three patterns (Quick Detail's own hatch library is not ported); R12 has no hatch fill or pattern; no 3-D (increment 4). Blocks, line types and pattern hatches were gaps in increment 1 and are now built.
- Assumptions to verify: a note's `size` is paper inches (confirmed in Quick Detail `noteLayout`: height = size × factor); solid hatch keys are `solid` and `steel` (confirmed in `hatch.js`); the y-axis is flipped on export so the drawing reads upright in CAD (a design decision, to confirm in AutoCAD).

## Goal

Generate 2-D drawing assets from the architecture library (Quick Detail details, Make-3D models) and export them for AutoCAD (DXF blocks, `.LIN` line types, `.PAT` hatch patterns) and Revit (3-D DXF mesh for a family import). Each output gets a linter score and a DXF viewer check.

## Current state (verified vs. unverified)

- **Verified (read in the repos):** the item shapes in `sketch_details` (stroke, hatch, note, dim, block, image), the units (real inches), the tag `make3d` read by Make-3D, and Make-3D's IFC exporter. Sources: `03 Projects/Drafting/research/02 library and 3d sources.md`.
- **Verified (search, Autodesk help pages):** DXF blocks (BLOCK, ENDBLK, INSERT), `.LIN` and `.PAT` syntax, Revit family DWG import, Revit fill pattern import. Sources in `research/01 cad formats.md`.
- **Partly confirmed:** DXF `LTYPE` table, Revit `;%UNITS=` and `;%TYPE=MODEL` comments, R12 suitability. Quick Detail's v1 exporter already writes an R12 DXF with an `LTYPE` table (`Quick-Detail/history/v1/js/export.js`), written by hand and not opened in AutoCAD here.
- **Unverified:** whether the Revit family editor takes DXF (only DWG was seen), whether `.LIN` loads in Revit (not found), custom hatch group codes in DXF `HATCH`, linetype text syntax, the 2026 Revit fill pattern page.
- **Not checked:** the actual rows in `sketch_details` (no sign-in in this session).

## Decisions taken (provisional, see convo v0.1 for the choices)

- R12 (AC1009) DXF first, in real inches with `$INSUNITS`.
- DXF out, DWG by AutoCAD's save. No DWG writer.
- Read-only library, owner sign-in, `platform_is_owner()`.
- Linter is a legibility score with the checks in view. Not a design review.
- Embedded reader: own small parser (proposal; Q11).

## Next steps

1. Jimmy opens a test DXF in AutoCAD (and a Revit family import if he can) and reports what opened and what did not. That is the gate for increment 2.
2. Increment 2: blocks (`BLOCK` + `INSERT`), line types (`.LIN` text + `LTYPE`), hatch patterns (`.PAT` text + `HATCH`), `dim` lines and text. A test set in `tests/` (synthetic, no real drawings).
3. Research still open: the Revit family DXF question (does the family editor take DXF), whether Revit loads a `.LIN` file, the 2026 Revit fill-pattern page, DXF `HATCH` pattern group codes, the linetype text syntax.
4. Parameters for the Revit family export come later (Jimmy: "keep the parser light, expand as needed").

## Round log

### 2026-12-08: "Bed test" drafted and labelled (local, not committed)

- Read the library detail "Bed test" (21 freehand red strokes, tag `make3d`, scale 3"=1'-0") from `sketch_details`, read only. Its items are strokes only, no hatches or notes.
- Apple Pencil strokes carry hand wobble, doubled outlines and stray dots. Read each one for intent and redraw it as clean geometry: bed rectangle with the headboard at the top, straight duvet fold, two pillows, two side tables with lamp circles, carpet with its top edge only where it shows beside the bed, and two foot boxes. Stray dots dropped.
- Labelled the copy: title, BED, CARPET, SIDE TABLE (x2), PILLOW (x2), LAMP (x2), FOOT REST (x2), with leader lines. Exported AC1027, 32 entities, all validity checks pass, linter score 100%, DXF reads back with no errors or warnings.
- Output is in `03 Projects/Drafting/private/bed-test/` (gitignored): the DXF and the labelled detail JSON. Nothing from it is committed.
- Open: the stored coordinates are in real inches, so the bed reads about 3.8 in wide. The sketch is probably in another unit (feet?) or at another scale. Needs Jimmy's answer before the export is used. Not multiplied by any factor (rule: real inches, no scale on export).
- Open: the two boxes at the foot are both labelled FOOT REST. Confirm the second box's identity.
- Open: the lamp circles are read as lamps on the side tables. Confirm.
- Rule learned: Apple Pencil input needs intent review, not tracing. Logged in `Drafting/lessons.md` and promoted to `04 AI/lessons_pool.md` (section 1, Process, items 21 and 22).

### 2026-12-08: "Bed test" V2, queen at real size (local, not committed)

- Jimmy asked for V2: a queen bed, a pair of proportioned bedside tables, the foot piece as a small seat with cushions, and a nice carpet. He also said to scale everything up, which settles the unit question from the round above: the drawing is at real size now, not the sketch's stored size.
- Drawn from intent, not traced. Sizes (real inches): queen frame 64 × 86 with a 6" headboard band, mattress 60 × 80; two pillows 20 × 26; bedside tables 24 × 18 with a 2" inner top and a 10" lamp circle, 6" from the bed; ottoman bench 40 × 18 with two 16 × 14 cushions; rug 144 × 132 (12 × 11 ft) with a 6" inner border.
- Carpet is a diagonal weave (`diag` pattern, 0.125 paper inch = 0.5 real inch at 3"=1'-0"). The rug is cut on the furniture edges, so 45 hatch cells sit on open floor and none cross furniture.
- Exported `bed-test-v2-queen.dxf` and its detail JSON in `03 Projects/Drafting/private/bed-test/` (gitignored). V1 files are kept. Validity passes, linter 100%, DXF reads back with no errors or warnings (75 entities: polylines, hatches, text).
- Read as "ottoman": "little man cat ... a little seat with cushions on top" was taken as an ottoman. Confirm.
- Assumed, to confirm: the frame and pillow sizes above (standard queen, not measured), and the rug size.
- Not checked: the diagonal weave in AutoCAD. The hatch is present in the file; its look is the first thing to check when Jimmy opens it.

### 2026-12-08: "Bed test" V3, after review of V2 (local, not committed)

- Feedback on V2: the side tables lost their feel as tables; the folded sheet was lost; the carpet should sit only at the foot of the bed, as in the sketch.
- Tables: rounded top with a 2" lip, a drawer front with a pull, and a two-part lamp (4.5" shade, 1.8" base).
- Folded sheet: a turned-back sheet drawn as two soft curves (fold edge and hem, 4.5" apart), running diagonally from the right side at y 36 to the left side at y 50, as in the sketch. The straight duvet line is gone.
- Carpet: a 10 × 5 ft foot rug (120 × 60 in) that starts at mid-bed (y 66) and runs out past both sides and the foot. Its edge and inner border break where the bed sits on it. The weave covers only the open floor (35 hatch cells).
- Exported `bed-test-v3-queen.dxf` and its detail JSON in `03 Projects/Drafting/private/bed-test/` (gitignored). V2 and V1 files are kept. Validity passes, linter 100%, DXF reads back with no errors or warnings (82 entities).
- Assumed, to confirm: the rug size (10 × 5 ft) and the fold position, both read from the sketch and the feedback, not measured.

### 2026-12-08: "Bed test" V4, pillows in landscape (local, not committed)

- Correction: queen pillows lie across the bed, long side across the width, not upright. The V3 pillows were drawn upright.
- Pillows are now 26 × 20 in each, side by side across the mattress with a 2" gap and 3" at each side.
- Exported `bed-test-v4-queen.dxf` and its detail JSON in `03 Projects/Drafting/private/bed-test/` (gitignored). Everything else is as V3. Validity passes, linter 100%, DXF reads back with no errors or warnings (82 entities).

### 2026-12-08: "Bed test" V4, human-scale check (no new drawing)

- Asked to check human scale against dimensions.com. The host did not resolve from this session (DNS failure), so the check used retailer and buying-guide sources. Nothing was read from dimensions.com itself.
- Queen: mattress 60 × 80 (matches V4). Frame usually 62–65 × 82–85; V4 frame is 64 × 86, so the length could come down to about 84.
- Bedside tables: 24 × 18 (V4) sits inside the usual 21–28 wide, 16–20 deep, 24–28 tall. Fits.
- Ottoman / bench: bench ottomans are usually 43–48 long and 18–20 deep; footstools are about 14–27 wide. V4's 40 × 18 is slightly short for a bench; 44 × 20 would match.
- Pillows: queen pillow 20 × 30, standard 20 × 26. V4's 26 × 20 landscape is the standard pillow, which is the right fit for a queen with two pillows.
- Rug: bedroom rugs are commonly 5×8, 6×9, 8×10 ft. V4's 10 × 5 ft foot rug is a non-standard width; 5×8 (60 × 96) or 6×9 would be more usual.
- Not applied yet: frame length, ottoman, and rug size. Waiting for Jimmy's go-ahead.

### 2026-12-08: "Bed test" V5, sizes from www.dimensions.com (local, not committed)

- The host is www.dimensions.com (with the S). It was added to the Default environment's allowlist (`www.dimensions.com`, `dimensions.com`). The fetch agent still failed to resolve it, so the pages were read with curl through the proxy.
- Figures used (dimensions.com element pages): queen bed mattress 60 × 80 in, depth 9–12 in (`/element/queen-beds`); Morrison bedside table 24 × 18 × 22 in (`/element/morrison-bedside-table`); Mimico storage ottoman 50 × 21 × 16 in (`/element/mimico-storage-ottoman`); Jens ottoman 23.5 × 21.5 × 15 in (`/element/jens-ottoman`); armchair-pair layout pairs with an 8 × 5 ft rug (`/element/living-room-layout-armchair-pair`, from search); Floyd platform queen frame 66.5 × 86 in (`/element/floyd-platform-bed`, from search).
- No pillow page was found on dimensions.com, so the pillows stay at 26 × 20 in (landscape), as V4.
- Changes in V5: ottoman 50 × 21 in (was 40 × 18), with two cushions 21 × 15 in. Rug 96 × 60 in (5 × 8 ft, was 120 × 60) at the foot of the bed. Tables 24 × 18 in and frame 64 × 86 in unchanged.
- Exported `bed-test-v5-queen.dxf` and its detail JSON in `03 Projects/Drafting/private/bed-test/` (gitignored). V1–V4 are kept. Validity passes, linter 100%, DXF reads back with no errors or warnings (82 entities).

### 2026-12-09: how the project fits together, front index, tracing framework

- How it works: the drawing page (`index.html`) loads only the three synthetic samples. Searching the architecture library is increment 3 and is not built. The bed plans were made by scripts: they read the library detail with a direct query, then ran the same pipeline code (`js/pipeline.js`) locally. The DXF and detail JSON stay in `private/`.
- Front index: `03 Projects/Drafting/contents.html`, built from the folder by `tools/build_contents.js`. A GitHub Action (`.github/workflows/drafting-contents.yml`) rebuilds it on every change, so it is not edited by hand. Static GitHub Pages has no directory listing, so the build step is what makes it automatic.
- Tracing framework: `03 Projects/Drafting/research/03 tracing framework.md`. Lessons from the rounds stay in `lessons.md`.
- Not yet run: the Action itself (it has not run on GitHub yet). The generator was run locally and the Drafting tests pass (19 of 19).
