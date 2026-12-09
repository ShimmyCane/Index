# 03 Tracing framework: from a pen sketch to a drawing

Status: first version, 2026-12-09. Written after the bed test rounds V1 to V5 (see `04 AI/Drafting/brief.md`). Lessons from those rounds are in `04 AI/Drafting/lessons.md`. This note is the method; the lessons are the record.

## When to use it

A sketch from a pen or tablet (Apple Pencil, Quick Detail strokes) that should become a clean drawing: furniture plans, details, layouts. Use it before any export.

## The steps

1. **Group the strokes by place.** List each stroke with its bounding box. Put strokes that sit in the same spot together. Do not trace anything yet.
2. **Name each group by what it is meant to be.** Ask what the hand meant: a bed is a rectangle, a duvet fold is a line, a lamp is a circle on a table. Write the name next to the group.
3. **Count duplicates.** Two outlines for one object are one object drawn twice. Keep the pass that matches the others; drop the rest.
4. **Drop taps.** A single-point stroke is a tap, not a line. Remove it.
5. **Redraw as clean geometry.** Rectangles as four corners, lines as two points, curves as a short run of points. Keep segments longer than 1/16 real inch (the linter's clean-lines floor at 3"=1'-0"). A 36-point circle of radius 0.26 in breaks it; 24 points is enough.
6. **Check the size against a reference.** Use a known object's size, not the sketch's stored coordinates. Pick the reference first, record its source page, and check the drawing against it. Stored coordinates can be in the wrong unit: ask before rescaling.
7. **Check the shape, not just the outline.** Does a table read as a table (a top, a lip, a drawer, a lamp)? Does a rug sit where it sits in the room (under the bed or at its foot)? Compare with the sketch, then with the reference.
8. **Label.** Titles, then each object. Put labels outside the drawing when the object is covered (hatch, another object). Leader lines go from the label to the object.
9. **Export and read back.** Run the pipeline, check validity and the linter score, and read the DXF back. Confirm the filename and the entity count of the file you read.
10. **Render and look.** Draw the read-back entities (not the source) to an image, and check placement. Hatch-filled regions can hide lines, so draw them with a light fill as a second look.
11. **Record.** Add a round entry to `04 AI/Drafting/brief.md`: what changed, what was assumed, what is open. Add lessons only when they are new.

## Checks for each round

- Every object is named, and every name matches the sketch.
- No object is drawn twice. No stray taps.
- Sizes come from a cited reference, with the unit stated.
- Hatch (carpet, rug) covers only the open floor when furniture sits on it.
- Labels do not overlap each other or the drawing.
- The export passes validity and reads back with no errors or warnings.

## Open questions to ask, not guess

- Unit of the stored coordinates (inches, feet, or a different scale).
- Identity of any object read from a single stroke or an unclear shape.
- Whether a shape is a feature the owner wants (lamp, pillow, drawer pull) or a stray mark.
