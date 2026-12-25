# Drawing on Vellum: lessons

## 2026-12-22
- **A long brief is not the purpose.** The brief read as architecture; the owner wanted invention and a way to test together. Ask what the first session with it will look like, before building on the examples in a brief.
- **A spoken definition needs a sentence that names the sheet.** "This is a plan" defines; "the plan is to add a perch" must not. Test the false phrases as well as the true ones.
- **A stand-in database should refuse unknown columns**, so the browser test catches drift from the migration.
- **A local copy must not push before it has compared.** A second device with an empty board would have overwritten the work.
- **Empty a timer's queue safely.** Switching boards emptied a queue a timeout was still waiting to read. The browser test's zero-errors check caught it.
- **A security test needs a control.** Run it once against an open policy and see it report the leak; a wrong stand-in for the sign-in function otherwise looks like a fault in the script.
- **Parallel agents on one page:** give each a worktree and its own new file, and say which parts of the shared file it may touch. Two conflicts resolved in minutes; then test the features together, which neither agent could.
- **Look at the drawing, not its measurements.** The first skate was built from stroke sizes and boxes, and missed the wide ears, the curled blade and the zigzag support. Drawing the strokes as a picture showed all three.
- **A detail sketch needs a place before a meaning.** A W between two lines was read as two blades. Checked against the front view (one stem, one blade), it fits between the sole and the blade as the support.
- **Test two features on one object, not only side by side.** Every suite passed after merging maximize and versions, but the version buttons were missing on a maximized view. The real model showed it.
- **A new version is a delete and an add in one revision.** The old version stays in the log and can be pinned.
- **A window that refits itself needs an "I placed this" mark.** The model growing would have moved a drawing the owner had just placed; `rect.hand` stops it, and a whole stack shares it.
- **Check an exported file with someone else's reader.** Our own test can only confirm our own idea of the format. ezdxf and trimesh read the real skate at the same size in inches.
- **A new kind of item changes old defaults.** Letting 3-D views be overlaid put one first in the "lay over" list; the older overlay test caught it.
- **Read the notes again just before merging.** Two more had come in while the first seven were being built, and one changed how a feature just built should behave.
- **Move the model under the drawing by re-reading the drawing.** An offset stored beside the strokes would make every size and touched part wrong for the AI. Giving the strokes new inches keeps one truth.

## 2026-12-22 (1.1.0)
- **Chain the privacy scan to the commit with `&&`.** Run as separate lines, the scan said BLOCK and the commit went ahead. It had not been pushed, so it was redone.
- **One written contract before parallel builders.** The record's shape, the function names and who may touch which file, in one page. Three builders then worked in one folder without a conflict.
- **A list copied before an upload is stale after it.** Writing it back undid whatever moved, came or went meanwhile. Change one item by its id instead.
- **An old version that shares the data limits the new one.** Test both ways: the new field survives a visit to the old page, and a sheet made there opens in the new one.
- **Sketch an idea so that it answers a touch.** A rain sketch that really runs showed that a drip groove alone still leaks 22% under the frame; the upturn stops it. A picture would have hidden that.
- **Write the unit in the contract, then test one builder's number against the other's.** The library said a detail was 10 inches wide and the sheet made it 40: one builder multiplied real inches by the scale, and its own test expected the mistake.
- **Test a dialog inside the real page.** Two windows used a `<header>` element and picked up the page's fixed header. Each had passed in a page of its own.

## 2026-12-23 (1.1.0, the picks)
- **Time the frame, not the script.** The page reported 0.6 ms a paint while each frame took 40 ms on a sharp screen: canvas work is done after the script returns. Read one pixel back to time it, at `deviceScaleFactor` 2, against the version before.
- **What does not change should be a picture.** Enlarged patterns and gradients over the whole screen cost 25 ms a frame; the same table kept as a picture costs 2.
- **An old test that fails may be the first to see it.** "Two strokes within 5 seconds" failed because drawing had become slow. Raising the 5 seconds would have hidden it.
- **Moving an origin moves everything measured from it.** Defining a sheet moved its lines and left its photos. Put all that is measured from the origin in one function.
- **Two answers need two rules.** For water a small gap is a hole; for telling inside from outside it must be closed. One grid for both gave wrong answers for one or the other.
- **No figure, no answer.** Two boards had no stiffness worth trusting, so they are listed and disabled, not guessed.
- **Check that things overlap, not that one is lower than another.** A layout check that assumed the gear sits at the foot of the page failed when it moved up a row, with nothing touching.

## 2026-12-23 (1.3.0, animation on the board)
- **Look for a request that was not in the notes.** He had asked for the animation in the panel before; it was in no note and was missed. When he says "I had requested", write the request in the convo at once.
- **Do not offer everything because it is possible.** Any drawing can be a path, so all were listed, and the list made no sense. Let the person mark the few that are meant for it.
- **Two kinds of delivery.** Drawings go to the database and show at once; code needs a merge. Say which part is where.
- **Play each example, not only the sample.** The birds and pedals never played in the two examples: their models are version 0 and the loop began at 1.
- **A class name is shared by the whole page.** `small` on the panel picked up a page rule and moved it 6 px. Measure a placed panel against its frame.

## 2026-12-23 (1.4.0, numbers, stacks, tools)
- **When a label can be edited, stop building ids from it.** The page named a sheet `<project>-<letter>`, and so did the tool that saves an AI's reply. After renumbering it would have marked another sheet. Look sheets up by number.
- **One more button can push a toolbar off a phone.** Three layouts failed before a tab above the rows worked. Run the layout checks at phone width for every added control.
- **Measure what the tools cover before fitting full screen.** A second row of tools lay over the 3-D view's own buttons. Fit the drawing above the rows' real height.

## 2026-12-23 (1.5.0, CAD tools and lenses)
- **Look at his data before designing.** One read showed he had already drawn a detail in place inside its bubble. That settled what a lens does.
- **A bar at the bottom covers the drawing.** A tap meant for the sheet hit **Done**. The CAD bar went to the top.
- **With a selection, a style change is for the selection only.** It had changed the pen too, and later lines came out green.
- **A bubble on a section is crossed by its lines.** Filling the closed area round a tap found half of it. Look for the drawn loop first.
- **What is hidden must not be erased.** A lens covers lines; the eraser now leaves them alone.
- **`node --check` does not catch a clashing name** used before it is made. Only the browser test did ("Cannot access before initialization").

## 2026-12-23 (1.5.0, shield, tutorial, shortcuts)
- **A tool that lies on the paper also catches the other hand's gesture.** A rub that began on the shield's metal dragged the plate. Ask the pointer type: the Pencil rubs, a finger moves.
- **Save a setting at once.** A 300 ms delayed save lost a changed shortcut on a quick reload.
- **Help text is a list, not scattered attributes.** One `TIPS` table finds what is showing, and a test catches an id that no longer exists.
- **A test that looks only at the page misses covering.** The "turn off" pill sat over the side panel on a phone; a screenshot showed it.

- **Nine older browser tests keep their own stand-in database.** A new table must be added to each, and they now read every numbered SQL script.

## 2026-12-24 (1.6.0, cuts and sections)
- **"It is red" meant "not accepted yet".** All 504 parts of the model were proposals. Read the data before changing colours. A status colour that covers everything says nothing; make it a switch.
- **Look at the real model, not a sample.** A wide ground slab made view depth start far out from the walls. No made-up shed would have shown it.
- **Every part is convex, so a cut is short.** Clip the points, join the pairs that cross the plane, take the hull. A ring is the one exception.
- **A filled cut in 3-D needs no new geometry.** Clip with a plane and paint the inside faces flat and dark.
- **One function for "which way does this sheet look".** Painting, hit tests and the AI's reading all take `viewOf(sheet)`, so a turned-round elevation is right everywhere.
- **Script the steps done every time:** version and tint, all tests, pictures of a model, walls from a few numbers.

## 2026-12-24 (tracing a detail from a picture)
- **Scale from a known height first.** Measure the course pitch in the picture's pixels, then place the picture and every point from that one number. A second known width checks it.
- **Render with the app's own painter before saving.** Loading `cad.js`, `detail.js` and `paint.js` into a blank Playwright page shows exactly what the sheet will draw.

## 2026-12-24 (tracing six details and a building section)
- **Read the scale from the picture, not the paper.** The picture's own dimensions (60'-0", a CMU course height, a 1/4"=1'-0" bar) fix the inches. Check two of them: a sum that disagrees means the drawing's numbers are wrong, not the trace.
- **Trace in the units the sheet keeps.** Sheet units are inches. Mapping picture pixels to real inches with one linear factor, then drawing, avoids a second rescale later.
- **A dimension reads its length from its endpoints.** Put the endpoints on the drawn lines and the text follows. A printed value that doesn't match the lines shows up as a difference, not a typo.
- **Text height is in sheet inches.** A 0.8" height on a 1,060" sheet is 1 px: check the render at the size it will be seen. Dimension text needs about 8" there.
- **Keep the user's own measurements.** A scale line already on a sheet is the anchor; new strokes go beside it, never over it.
- **Back up before every write, and write against `updated_at`.** Every save in this session read the row first and sent the old timestamp, so a change made elsewhere would have been refused, not overwritten.
- **A test render is not the app.** Renders use the app's painter, not the page. Say so, and ask the owner to check the sheet on the iPad.

## 2026-12-24 (1.7.0, PDF print sets)
- **Make the window follow from the page.** A print's window is worked out from the page and its scale, never stored by hand, so trace on any page stays put through flipping and resizing.
- **Hide by rule, in one place.** Traces of other pages are filtered in the list of shown sheets, so painting, touch, stacks and the Sheets panel all agree.
- **Draw on the solid thing and get the trace.** Asking for a button press first would lose the first line.
- **Turn off script evaluation in pdf.js 3.11** (CVE-2024-4367).
- **A snip is a one-page set.** It then gets trace, scale, saving, deleting and light drawing for free.
- **Three picture sizes, chosen by screen pixels.** Draw prints straight from the decoded picture, with no canvas cache. 123 prints painted in about 9 ms in headless Chromium (not measured on an iPad).
- **Read a big PDF through `PDFDataRangeTransport`** over `file.slice`, not one `arrayBuffer()`.

## 2026-12-24 (planning the 2.1.0 rewrite)
- **Archive the version that is live, unchanged.** Bumping the live page just to link to its archive would make the archive a copy of something else.
- **Check that an archive stands alone.** The test fails if the frozen page asks for any file outside its folder.
- **Count before redesigning.** Notes stop at 1.4.0, so counts of saved sheets, text and hatches showed what the drawings need. Say which counts come from Claude's own tracing.

## 2026-12-24 (building 2.1.0 with four builders)
- **Write the contract and the shared core before starting agents.** Records, one way to change them and the command list were done and tested first; the four then built at once in one folder with no merge.
- **One owner for each file, one marked block each in `index.html`.** No two agents wrote the same file.
- **Ask each agent to put a rough working version in place first.** The others could then test on the real page instead of on stand-ins.
- **Let agents message each other.** Passing every request through the lead cost turns until they had each other's addresses.
- **Make the stand-in database as strict as the real one.** Checking `not null` as well as column names caught that a deleted record would have been refused.
- **One entry for each command** gives the button, key, help, search and usage count together.
- **One row for each line** in place of one row for a sheet: two devices can draw on one sheet, and no sheet's save grows with its age.
- **A usage limit can stop all agents at once.** Commit a snapshot, set a wake-up, resume them by message; they keep their context.
- **Check unreviewed agent work before committing it:** outside addresses, network calls, private names, files outside the project.
- **Look at the owner's real work in the old and new version side by side** (a private copy, never committed). Counts and boxes all matched, yet words were 40% too large, capitals were lost and square corners were rounded. Only the pictures showed it.
- **"Closed while busy" needs its own test.** Work in progress (a line half drawn, a recording, a large save on its way to the device) was lost when the page closed or another project opened. A `leaving` event, told while the old project is still open, gave every part one place to finish.
- **Let a checker try to lose work before anything else,** and report each finding at once instead of at the end.
- **Two devices and a deletion:** send the deletion of a container (sheet, project) after what was in it. Whoever sees it gone then knows that anything left is new work, and can bring it back.
- **Fixed ids on example data mix two people's projects** once both sign in. Give each look at an example its own id.
- **A test that fails now and then is telling the truth about something.** One passed only because it landed in the middle of another save.
