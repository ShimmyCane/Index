# Drawing on Vellum: AI brief

**Started:** 2026-12-22. **Status:** idea. Convo v0.1 written; waiting for answers. Nothing built.

## What it is
An endless board of sheets (plans, sections, elevations, 3-D views, sketches) with vellum layers. Accepted strokes become operations on one model. Design: `03 Projects/Drawing on Vellum/schematic.md`. Owner's words: `vision.md`.

## Sources read
- Quick Detail at `9322299`: `sketch/core.js`, `paint.js`, `analyze.js`, `author.js`, `blocks.js`, `units.js`, `lanes.js`, `docs/supabase-sketch.sql`. Pure modules are reusable; `sketch/app/` is not (shared global scope).
- Make 3D at `20008e2`: `js/core/`, `js/viewer/viewer.js`, `tools/drawings.js`, `supabase/001`, `002`. No wall or opening type; perspective camera only; no section cut.
- Spike (scratch, not committed): wall with window as four boxes, `checkOperation(model, op, world)` accepts each (argument order: model first); volume exact.
- Architecture database (table list only, 2026-12-22): no `vl_` tables. The list's row counts read 0 for every table, so do not rely on them.

## Waiting on the owner
Convo v0.1: objects or geometry; what the first build proves; who reads strokes; device; software; existing work on the board.

## Lessons to apply
D3, D5, D13, D18, T10, P14, H2, H6, A10, T3, S1, S3, S4, S5, S9, S11, W2, W12. How each applies: the table at the end of the schematic.
