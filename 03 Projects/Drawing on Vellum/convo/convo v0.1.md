# Drawing on Vellum: convo v0.1

First round, before any build. Written 2026-12-22. Your brief is in `vision.md`; the design is in `schematic.md`.

## What I found first

- Quick Detail already draws in real inches on an endless sheet, with strokes, notes, dimensions, hatches, branches of history and a cloud copy. Its drawing code can also make the low-resolution previews.
- Make 3D already builds a model by replaying a list of operations and checks each one against rules. That is your "operations, not drawings" layer, for boxes and simple solids.
- Make 3D has no wall or window object and its viewer is perspective only. Vellum would add the objects and derive its own plans, sections and elevations.
- I ran a wall with a window through Make 3D's engine as four boxes. It was accepted and the volume was exact, so a CAD kernel is not needed for the first build.
- The two tools disagree on direction: Quick Detail has y pointing down, Make 3D has Z pointing up. Each sheet will carry its own frame to convert between them.
- Nothing is built yet and no database table has been created.

## Questions

1. **Objects or geometry:** Your brief asks which underlying model feels closer. What should the database hold?
   - Objects (walls, openings, floors) in the database, free drawing on the vellum, and a stroke stays a sketch until it is recognised (suggested)
   - Geometry first (points, lines, surfaces, solids) with objects recognised later, which needs a CAD kernel from the start
   - Objects only, with no free sketching

2. **First build:** What should the first version prove?
   - Drawing changes the model: one room with a plan, elevation, section and 3-D view on a small board (suggested)
   - The board first: your existing drawings and scenes as sheets, low-resolution until zoomed, with no drawing into 3-D yet
   - Both in one build, which is bigger and slower to review

3. **Who reads the strokes:** How should a drawn line become a wall?
   - Plain rules first, and AI later through a reply you paste in, with no key in the page (suggested)
   - AI from the start, through a server function that holds the key, where each reading costs money
   - Rules only, no AI

4. **Drawing device:** What do you draw with first?
   - Computer with a mouse or trackpad, then iPad pen (suggested)
   - iPad and Apple Pencil first
   - Both from the first build

5. **Software:** Your brief suggests React, TypeScript, OpenCascade and SQLite. What should it be built with?
   - Plain HTML and JavaScript reusing both repos, Supabase for storage, and a CAD kernel only when curves or booleans need it (suggested)
   - React and TypeScript as in the brief, which rewrites the reused code and adds a build step

6. **Your existing work:** Should the board show the drawings and scenes you already have?
   - Yes, as read-only sheets linked to the originals, with vellum on top (suggested)
   - Yes, copied in so their own lines can be changed
   - No, start clean
