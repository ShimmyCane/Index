# ShimmyPDF: AI brief

**Started:** 2026-12-31. **Track:** B. **Status:** MVP 0.1.0 (build b1), in draft PR 487.

## What it is
A light online PDF markup tool for reports and architecture sets. Design: `03 Projects/ShimmyPDF/schematic.md`; code contract: `CONTRACT.md`.

## Next
1. **Database, not applied.** On 2026-12-31 `apply_migration` timed out on an unanswered confirmation; a read-only check showed nothing was created. With Jimmy's go: apply `supabase/001_spdf.sql`, run `test_001_spdf.sql` (every row true), deploy `supabase/functions/spdf-file` with verify_jwt off, then try sign-in, share, view and live links for real. Update `database.json` and `04 AI/Supabase/brief.md`.
2. Jimmy tries it on his computer and iPad with a real set (kept off the repo).
3. A PDF actually marked up in Bluebeam, made from a synthetic sheet, to test the round trip.
4. Notes for improvement box in ⚙️.

## Known limits
- Page thumbnails show the PDF only, not markups.
- Editable saves are not redaction; flattened and shared copies drop cut content.
- One live link per file; visitors cannot add or remove pages.
- Compare can miss lines under about 1 pt, very light grey, colour-only changes and wording inside scans.
- Dropbox, Drive and Box open only, and need app ids (`js/cloud/files.js`); Box also needs a token function. No save-back.

## Not verified
Real iPad, Safari, Pencil; printer; Acrobat or Bluebeam files; 50 to 200 MB sets; live sign-in and sharing.

## Reuse
`ShimmyCane/Drawing-on-Vellum` (cloud files, share pattern); QC keynotes (PDF markup export).

## Lessons to apply
W1, W2, W3, W12, D2, D5, A10, A12, A26, T3, P14, T10, P17, P3, H6, H8, H1, S8 (how each applies: the schematic's table).
