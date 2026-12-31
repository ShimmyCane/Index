# ShimmyPDF convo v0.1 (2026-12-31)

Request: a PDF tool lighter than Bluebeam, online, links easy to share, storage linked to Box, Dropbox or other; for reports and architecture sets; Track B. The full function list is in `../schematic.md`.

## What I found first
- Drawing on Vellum already opens a PDF from Dropbox, Google Drive and Box; it is waiting on app ids, and it cannot save back.
- Box needs a client secret to sign in, so it needs a small server function. Dropbox and Google Drive are expected to work from the page alone (not yet checked against current docs).
- pdf.js and pdf-lib are free to use and fit this repo's licence.
- A vector snip can keep what is outside the cut hidden in the file, so it is not redaction.
- The whole list is several builds. The proposed order is in the schematic.

## Questions

1. **First build:** After open, view and save, which should work first?
   - Mark up and review: notes, shapes, markup list (suggested)
   - Compare two sets and cloud the changes
   - Scale, dimensions and counting
2. **Where you work:** Which device matters most?
   - Computer with mouse and keyboard (suggested)
   - iPad with Pencil
   - Both equally from the first build
3. **Typical file:** How big is a set you would open?
   - Reports and small sets: under 50 pages, under 25 MB
   - Project sets: 50 to 200 pages, up to 200 MB (suggested)
   - Larger than that
4. **Storage first:** Which place should open and save first? Files on your device come first either way.
   - Dropbox (suggested)
   - Box
   - Google Drive
5. **Share links:** What should a link give the person?
   - [multi] A view-only copy in ShimmyPDF, which I can revoke (suggested)
   - [multi] The storage service's own link to the file
   - [multi] A copy they can mark up and send back
   - [multi] Live markup by several people at once
6. **Other PDF tools:** What must round-trip with Bluebeam?
   - Bluebeam opens my markups and can edit them (suggested)
   - Also: I open and edit markups made in Bluebeam
   - Neither; a flattened PDF is enough
7. **Critical changes:** In a comparison, what counts as critical? Everything else is minor.
   - [multi] Changed dimensions and numbers (suggested)
   - [multi] Added or removed walls, doors, openings and other linework (suggested)
   - [multi] Schedule cells (suggested)
   - [multi] Note and specification wording (suggested)
   - [multi] Title block, dates and revision marks
8. **Diagram alt text:** Who writes the description of each diagram for the summary?
   - Copy a prompt into an AI chat and paste the answer back; no key in the app (suggested)
   - I type them
   - The app calls an AI itself, through a server
9. **Users:** Who uses it?
   - Only me; others only open links (suggested)
   - A small team, with names on their markups
10. **Drawing on Vellum:** How should the two relate?
    - A separate app that copies the useful pieces (suggested)
    - Add these functions to Drawing on Vellum instead
11. **Never:** What should never happen in this tool?
    - [multi] My original PDF is overwritten without being asked (suggested)
    - [multi] A file leaves my device without me choosing it (suggested)
    - [multi] A shared copy carries hidden cut content (suggested)
    - [multi] A dimension is shown from an unchecked scale (suggested)
