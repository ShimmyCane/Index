# User report: Drawing on Vellum, 0.1.0 to 1.7.0

2026-12-24. One user, an architect, on an iPad with a Pencil and on a PC. Drawn from the saved notes, the convo rounds and counts from the database. Project contents are left out.

**Limits:** all 17 saved notes predate 1.4.0, so there is no written feedback on the CAD tools, lenses, cuts or print sets. Many hatches, words and pen lines were traced by Claude at the owner's request, so the counts show what the drawings need, not what was tapped.

## What it is used for
1. Inventing small things: draw, say what it is, let the AI propose the model.
2. Building work: CMU and wood sections, details in call-out bubbles, plan and roof markups stacked by level.
3. Next: marking up PDF drawing sets on trace.

## What the counts say

| Counted | Number | What it suggests |
|---|---|---|
| Saved sheets | 71 (19 of them deleted) | Many sheets: finding one matters |
| Sheets rolled up to their name | 37 | The table fills up |
| Lines, words and fills | 2,459 | 282 hatches and 135 pieces of text: details are the real work |
| Sheets with a hand-placed window | 26 | Placing the drawing in its frame is used, so it must stay easy |
| Sheets with pictures under them | 11 | Tracing is a main way of working |
| Rescaled sheets | 14 | Setting scale is used, so it must stay easy |
| Model parts accepted / still proposed | 302 / 504 | Accepting is a step that gets skipped |
| Skating tracks, shaded backs | 3 each | Rarely used |

## What works: keep it
- Paper, table and tools that feel real.
- Draw, talk, stack, trace; one model behind every view.
- Work is kept on the device first; nothing was lost in the notes.
- Notes: all 17 are marked done.

## What gets in the way

| # | Seen | Where |
|---|---|---|
| 1 | The side panel takes a quarter of a PC screen. The Sheet panel is one long form: number, name, kind, cut, paper, grid, note, recording | PC screenshot |
| 2 | ⚙️ covers fields in the side panel | PC screenshot |
| 3 | Buttons for one sheet are in five places: on the sheet, in the panel, in ⚙️, in 🧰, and in nine different bars that come and go | `index.html` |
| 4 | The little buttons on a sheet are under the 44 px touch size, and ◢ covers the drawing | All screenshots |
| 5 | On a phone the title is cut, and the first message covers the save light | Phone screenshot |
| 6 | Emoji icons look different on each device | iPad against PC |
| 7 | The list of sheets has no search | 71 sheets |
| 8 | No rectangle, circle, arc or polyline; text is one line, capitals only; hatches have no angle or scale control; no loose-fill or masonry section hatch | The tracing test, 2026-12-24 (`04 AI/…/brief.md`) |
| 9 | A section is placed by typing a number, not by drawing the cut on the plan | 1.6.0 |
| 10 | No way to print sheets, or to save a whole project as a file | Searched the code |

## Asked for, not built
- Pull large PDFs straight from Dropbox, Google Drive or Box.
- A window into another project (an X-ref).
- Cut line drawn on a plan. Hidden lines. Curves. STL. Options A, B, C of a design.

## Never checked on the real thing
A real iPad and Pencil by Claude, live speech, a 100 MB PDF, a hardware keyboard on the iPad. The rewrite does not remove these gaps; the owner's tries are the test.
