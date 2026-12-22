# Drawing on Vellum: AI brief

**Started:** 2026-12-22. **Status:** test build v0.4.0, draft pull request, not merged. Database applied to the Architecture project.

## What it is
A test bench for inventing together. Lettered sheets (A, B, C…), each defined by what the owner says ("this is a plan"). An AI proposes parts for one 3-D model; the owner accepts. Design and how to test: `03 Projects/Drawing on Vellum/schematic.md`.

## Decisions (owner, 2026-12-22)
- Objects in the database, free drawing on top; a stroke stays a sketch until recognised.
- iPad and Apple Pencil first. Plain HTML and JavaScript, Supabase.
- An AI builds the model in the background; a Refresh button brings it in.
- Small inventions, not architecture.
- A collaboration to test with, not the AI doing it all.
- Start clean: no existing drawings on the board.
- Each project saves to and loads from the database.
- A Miro-like endless roll: any number of sheets and views, overlaid, staggered or folded to their names.

## Waiting on the owner
Convo v0.2 (letters, sheet words, first invention) and v0.3 (overlay, delete). Merge, to try it on the iPad.

## When asked to build
Read `03 Projects/Drawing on Vellum/AI_BUILD.md`. A pasted Copy for AI block needs only a JSON reply.

## Sources read
- Quick Detail at `9322299` and Make 3D at `20008e2`, read only. No code copied: Vellum has its own small model (parts) and views. three.js r160 vendored.

## Lessons to apply
D3, D5, D13, T10, P14, H2, H6, A10, T3, S1, S3, S4, S5, S9, S11, W2, W12. How each applies: the table at the end of the schematic.
