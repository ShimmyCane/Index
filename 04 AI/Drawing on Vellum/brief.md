# Drawing on Vellum: AI brief

**Started:** 2026-12-22. **Status:** test build v0.7.0, merged to the live site. Database applied to the Architecture project.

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

## Status (0.9.0)
First real project: Rabbit Skates, six sheets, sent and saved from a signed-in device. Model v1 (first build) and v2 (one blade, floppy ears) are in the database. Three notes from the test were built: maximize, versions with pins and Refresh, a list of notes.

Nine more notes were built in 0.7.0: 3-D slide and zoom, opacity and lock, 3-D overlays, stretch, viewports, export, quick delete, the save light, sheet names, the model under a drawing only when asked for, grids up to 100'.

## Animation (0.9.0)
🎬 on a 3-D view opens a panel with the Figure 8 track from sheet G: two skates without a body, a quarter lap apart. Each push is a glide and then a lift of the blade, then it sets down. Stylised, not a full model: the boot is a profile, the blade is thin. Plays two laps, then waits for Play. The code is in `js/anim.js`.

## Waiting on the owner
Convo v0.5 (does a 3-D overlay need to match in inches; is 60,000 points the right place for ISSUES). Convo v0.4 (is the zigzag the V or W he meant; a pin after an undo; notes per project). Still open from v0.2: letters and sheet words.

## When asked to build
Read `03 Projects/Drawing on Vellum/AI_BUILD.md`. A pasted Copy for AI block needs only a JSON reply.

## Sources read
- Quick Detail at `9322299` and Make 3D at `20008e2`, read only. No code copied: Vellum has its own small model (parts) and views. three.js r160 vendored.

## Lessons to apply
D3, D5, D13, T10, P14, H2, H6, A10, T3, S1, S3, S4, S5, S9, S11, W2, W12. How each applies: the table at the end of the schematic.
