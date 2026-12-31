# ShimmyPDF: AI brief

**Started:** 2026-12-31. **Track:** B. **Status:** idea; planning only, nothing built.

## What it is
A light, online PDF markup tool for reports and architecture sets. Design: `03 Projects/ShimmyPDF/schematic.md`.

## Next
1. Read Jimmy's answers to `convo/convo v0.1.md` (form: `convo v0.1.html`); record them in `convo v0.2.md`.
2. Build 0.1 (view, mark up, undo, save, print) with a home page tile and a smoke test on made-up PDFs.

## Reuse
- `ShimmyCane/Drawing-on-Vellum` (public): `js/features/cloudfiles.js`, `js/data/box.html`, `js/data/services.js` (open a PDF from Dropbox, Drive, Box; no ids yet), PDF import and Snip.
- QC keynotes (`ShimmyCane/QC-keynotes`, notes in `04 AI/Graduated/QC keynotes/`): pdf.js and pdf-lib vendored, editable annotations on export. Read its code before writing the save step.

## Not verified
- Dropbox save-back and Google Drive from a browser alone: from memory and a short search, not from current official docs.
- Box without a secret: a search found no PKCE support; check again before building.

## Lessons to apply
- **W1** Clarify before building: round 1 first.
- **W2** Verify on the real thing: large made-up set on Jimmy's device.
- **W3** What should never happen: convo question 11.
- **W12** Keep the seed small: 0.1 is view, mark up, save.
- **D2** Show the limits: compare and scale state what they may miss.
- **D5** Check scale: two-point check before dimensions.
- **A10** Build number on script links.
- **A12** Positive control: compare and scale reading run on known inputs.
- **A26, T3** Screenshot, zero errors, asserted numbers.
- **P14, T10** Pointer events; a pen stroke is intent.
- **P17, P3** Collapsed panels keep headers; nothing is removed by hiding.
- **H6, H8** Classic scripts; `shimmypdf.` storage keys.
- **H1, S8** GitHub Pages; publishable key only.
