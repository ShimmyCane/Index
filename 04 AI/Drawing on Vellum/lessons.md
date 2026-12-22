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
