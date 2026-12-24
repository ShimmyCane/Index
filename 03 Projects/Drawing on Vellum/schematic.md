# Drawing on Vellum

**Track:** B. Studio design, iPad and Apple Pencil first (paper and ink)
**Purpose:** A table for inventing and detailing: you draw and talk on numbered sheets, an AI proposes the 3-D model, you accept what is right.
**Status:** 2.1.0, written from a blank page (2026-12-24). Before it: `v1.7.0/`, a complete copy with its own schematic.
**Brief:** `vision.md` (your words). **Latest round:** `convo/convo v1.2.md`. **History:** `version log.md`.

## Try it

1. Open the page. With no account you get an example, the birdfeeder, kept on your device only.
2. **Draw** with the Pencil. One finger slides the table, two fingers pinch (⚙️ lets a finger draw).
3. **Tools** (on the side) has every tool and command, with a star to keep one on the side. What you can do with the thing you picked, or the tool in hand, is in the **one bar at the bottom**.
4. The **strip** on the other side opens one panel at a time: Projects, Sheets, This sheet, Words, AI, Notes, Usage, and ⚙️.
5. **Talk**, and say what a sheet is: *"this is a plan"*. Then **AI → Copy for AI**, paste into a chat, and paste the reply back. Accept or turn down each proposal.
6. On a plan, take **Cut line** and draw across it: a section sheet is made. Drag the line and the section follows.

**Signed in** (⚙️): your work goes to the database 3 seconds after you pause. The first time, it offers to bring over your 1.7.0 projects.

## What is new against 1.7.0

| | |
|---|---|
| Drafting | Rectangle, circle, arc and polyline, by hand or by typed size (`4' x 8'`); snap; text over several lines with a bending arrow; hatch angle, spacing and weight, with CMU and brick in section, grout, loose fill |
| CAD | A sheet or a stack saved as DXF: real lines, circles, arcs and words, in inches, on named layers |
| Sections | Draw the cut on the plan, at any angle |
| Projects | A sheet can be a window into another project, linked or bound; **Save a copy** puts a whole project in one file |
| Finding | **Find** (Ctrl+F or /) looks through numbers, names, notes, words and commands |
| Tracker | **What I use:** how often each tool and command is used, and what never was |
| Screen | Tools on the side of your drawing hand; one bar; one panel; a phone view for looking, turning prints, talking and notes |
| Saving | Each line is its own row, so two devices can draw on one sheet |

**Left in 1.7.0:** rain and sag tests, animation, splats.

## The code

About 15,900 lines in 123 files. The rules, records and who gives what: **`rewrite/contract.md`**. The pictures: `rewrite/schematics.md`. What it must do: `rewrite/features/`.

| Folder | What | Uses |
|---|---|---|
| `js/core/` | Rules with no screen: sheets, views and cuts, items, drafting, hatches, snap, DXF, the AI package, the 1.7.0 import | nothing above |
| `js/state/` | The open project (`document.js`: one way to change it, one Undo), what is picked, the command list, the tracker | core |
| `js/data/` | Device, database, syncing, files, projects | state |
| `js/board/` | Camera, touch, painting, picture sizes, 3-D | data |
| `js/tools/` | Every tool | board |
| `js/ui/` | Bars, strip, panels, dialogs, icons (`icons.js` is the one file to swap for your own set) | tools |
| `js/features/` | Prints, sections, bubbles, stacks, talk, AI, find, keys, help, tracker, settings | ui |

**Adding a command or tool** is one entry: `V.command({ id, name, icon, help, run })`. The button, key, toolchest, tutorial words, Find and tracker follow from it.

## Database (applied 2026-12-24)

Architecture project. Nine `vl2_` tables (`database.json`, `supabase/003_vl2.sql`), owner only, no row can be deleted, an older copy is refused. The `vl_` tables of 1.7.0 are only read. Files share the private bucket `vl-media`; ours are under `2/`.

**2.1.0 and 1.7.0 do not share new work.** A project is brought over once. What you draw in 1.7.0 after that stays there.

## Tests and limits

`tools/test_all.sh` runs everything; `--logic` the quick ones. `node tools/check_architecture.js` checks sizes, layers and links. The archive has its own: `v1.7.0/tools/test_all.sh`.

- Not tried: a real iPad and Pencil, a real phone, the live microphone, and DXF in AutoCAD, Rhino or SketchUp.
- **Dropbox, Google Drive, Box:** need public ids in `js/data/services.js`; the page says how. Box also needs a small server function. The iPad file picker reaches all three today.
- If one device's clock is set wrong (ahead), its older copy of a sheet's name or place can win over a later change.
- When rescaling a sheet, sheets that go with it cannot be left out one by one, as 1.7.0 allowed.
- DXF leaves out pictures and shading; dimensions are lines and words, not live CAD dimensions.
- A PDF up to 300 pages. A file over 25 MB stays on the device that has it.

## Later
Your own icons. Printing to PDF. Sharing with other people. Playback of a drawing (`rewrite/show_off.md`). 3-D print files (STL).
