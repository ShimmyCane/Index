# ShimmyPDF

Track: B, studio design (Jimmy, 2026-12-31): dense, formal, keyboard and pointer, paper and ink.

Purpose: a light, clean, online PDF markup tool, lighter than Bluebeam, for reports and architecture sets.

Status: MVP (0.1.0, 2026-12-31). Every function on the list is in the first build (round 1 answers: `convo/convo v0.2.md`). Tried only in headless Chromium on made-up files. The share-link database is applied and the function deployed; sign-in and sharing are not yet tried from the app.

## Used for
1. PDF reports, text and image based.
2. Architecture sets: plans, elevations, details, schedules.

## Requirements (Jimmy's list, 2026-12-31)

| Area | Functions |
|---|---|
| Files | cloud app; storage linked to Box, Dropbox or other; share by link; save, save as; print |
| Markup | text notes with arrows; boundary boxes with CSS-like styling; lines, polylines, arcs; counting and stamps; signature (pen only, not secure) |
| Drawing tools | dimensions with scale read from the page or detail; grouped symbols that build doors and blocks quickly; scale, stretch, rotate |
| Sheets | snip, cut, new sheet, paste (vector whenever possible); paste in place across pages |
| Review | compare documents and cloud the additions and deletions, tiered minor or critical; track markups by page, type, date, user |
| Panels | page panel; property panel |
| Output | infinite undo (JSON); summary: text, and diagrams with alt text, as JSON for light AI reading |
| Viewport | optional three.js 3-D viewer placed as a detail |

Anything not listed is a future goal.

## Design

**Hosting.** A static page on GitHub Pages: plain HTML, CSS and classic scripts, no build step. Files are read in the browser.

**Libraries (vendored, with licence files).** pdf.js (Apache-2.0) to show pages and read text; pdf-lib (MIT) to write PDFs; three.js (MIT) later, loaded only when a 3-D detail is opened. Add each to `THIRD-PARTY.md` when it comes in. MuPDF is AGPL, so it is left out.

**The original stays as it is.** Markups live in an operation log (JSON): each entry adds, changes or removes one object. Undo walks the log and has no limit, including after reopening.

**One markup record:** id, page, type, geometry in PDF points, style class, text, author, date, status, group. The track list filters on these.

**Save.** Save writes standard PDF annotations, so other PDF tools can read them, and carries the log with the file. Save as writes a new file, editable or flattened.

**Style.** Named classes (stroke, fill, dash, font, arrowhead) edited in the property panel, with a text box for CSS-like rules.

**Scale.** Set per detail region, not only per page. Read text such as `1/4" = 1'-0"` or `1:50`, show it, and ask for a two-point check before any dimension is trusted. A wrong scale is worse than none.

**Compare.** Line the two sheets up (two points), compare rendered pixels and positioned text, then place clouds as ordinary markups. Rules propose minor or critical; Jimmy can change any of them. Test on a made-up pair with known changes, so a missed change is caught.

**Snip and paste.** Vector where the source is vector. A vector snip can keep content outside the cut inside the file, hidden. It is not redaction. Offer a flattened copy for sharing.

**Storage.** One adapter per place, all with the same open and save calls.

| Place | Browser alone | Note |
|---|---|---|
| Device files | yes | first |
| Dropbox | expected yes (OAuth with PKCE) | save-back not yet checked against current docs |
| Google Drive | expected yes | needs registered ids |
| Box | no | token exchange needs a client secret, so a small server function |

Drawing on Vellum (`ShimmyCane/Drawing-on-Vellum`, `js/features/cloudfiles.js`) already opens a PDF from all three, waiting on app ids. It opens only; saving back is new work.

**Database.** Architecture project, `spdf_shares`, `spdf_ops`, private bucket `spdf-files`, function `spdf-file` (`supabase/`, `database.json`). Visitors have no account: a view link or a live-markup link, both revocable, and a nickname.

**Code.** Contract and file ownership: `CONTRACT.md`. `js/core` (document log, viewer, frame), `markup`, `measure`, `io`, `review`, `cloud`. Tests: `for f in tests/*.test.js; do node $f; done`.

## Build order first proposed (superseded: all built in 0.1)

| Version | Contents |
|---|---|
| 0.1 | open, page panel, property panel, zoom and pan; text, arrow, box, line, polyline, arc; undo log; markup list; save, save as, print |
| 0.2 | scale and dimensions; counts and stamps; scale, stretch, rotate; groups and symbols; signature; paste in place |
| 0.3 | compare and cloud |
| 0.4 | snip, cut, new sheet, vector paste |
| 0.5 | cloud storage and share links |
| 0.6 | summary JSON with alt text |
| later | three.js viewport; several users at once |

## Feedback plan
Notes for improvement box in ⚙️ (`/feedback-notes`), tagged by page and tool. Built (b2), kept on the device.

## Screen plan (Track B)
Page panel left, drawing in the middle, property panel right, tools in one thin top bar, markup list along the bottom. Panels open by default and collapse to their headers. Errors at the bottom, always visible. Full keyboard shortcuts.

## Lessons to apply
See `04 AI/ShimmyPDF/brief.md`; the same list is here so the design carries it.

| Id | Lesson | Rule for this project |
|---|---|---|
| W1 | Clarify before building | answer round 1 before 0.1 |
| W2 | Verify on the real thing | try a large made-up set on Jimmy's own device; say what was not tried |
| W3 | Ask what should never happen | round 1, question 11 |
| W12 | Keep the seed small | 0.1 is view, mark up, save |
| D2 | Show the limits with the result | compare and scale say what they may miss |
| D5 | Check scale against real sizes | two-point check before dimensions |
| A10 | Build number on every script link | `?b=` on each link, shown on screen |
| A12 | Positive control on every detector | compare and scale reading tested on known inputs |
| A26, T3 | Screenshot and numbers | zero JavaScript errors, assert counts and lengths, look at the page |
| P14, T10 | Pointer events; pen is intent | signature and drawing use pointer events |
| P17, P3 | Panels keep headers; hidden stays reachable | collapsing never removes a function |
| H6, H8 | Classic scripts; prefixed storage keys | keys start `shimmypdf.` |
| H1, S8 | GitHub Pages; publishable key only | no secret in the page |

## Open questions
Storage (Q4) was read as: the saved file carries its markup database, plus the cloud database for links. To confirm.
