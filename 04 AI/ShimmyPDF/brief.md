# ShimmyPDF: AI brief

**Started:** 2026-12-31. **Track:** B. **Status:** MVP 0.1.0 (build b2), in draft PR 487.

## What it is
A light online PDF markup tool for reports and architecture sets. Design: `03 Projects/ShimmyPDF/schematic.md`; code contract: `CONTRACT.md`.

## Next
1. **Database applied** 2026-12-31 (27 of 27 rolled-back checks; `spdf-file` deployed). Next: a real sign-in from the app, upload, view link and live link. Jimmy, 2026-12-31: SQL needs no permission; he has given it.
2. Jimmy tries it on his computer and iPad with a real set (kept off the repo).
3. A PDF actually marked up in Bluebeam, made from a synthetic sheet, to test the round trip.
4. Notes box is in ⚙️ (b2); read the notes he copies.

## Known limits
- Page thumbnails show the PDF only, not markups.
- Editable saves are not redaction; flattened and shared copies drop cut content.
- One live link per file; visitors cannot add or remove pages.
- Compare can miss lines under about 1 pt, very light grey, colour-only changes and wording inside scans.
- Dropbox, Drive and Box open only, and need app ids (`js/cloud/files.js`); Box also needs a token function. No save-back.

## Testing from a cloud session
The proxy adds its own credentials to Supabase requests, so curl from the container is not an anonymous test. Check anon rights in SQL (`has_table_privilege`).

## Not verified
Real iPad, Safari, Pencil; printer; Acrobat or Bluebeam files; 50 to 200 MB sets; live sign-in and sharing.

## Reuse
`ShimmyCane/Drawing-on-Vellum` (cloud files, share pattern); QC keynotes (PDF markup export).

## Lessons to apply
W1, W2, W3, W12, D2, D5, A10, A12, A26, T3, P14, T10, P17, P3, H6, H8, H1, S8 (how each applies: the schematic's table).

- 2026-12-31, build b3: "See more projects" in ⚙️ opens the Architecture category page. ShimmyPDF's home tile is still in Nursery.
