# Felix skittles

Track: A. Family play (kids' game, iPad first).

Purpose: Felix arranges Skittles on a graham cracker, takes a photo, and the page plays them on a piano.

Status: 0.5.0 (2026-12-24, `index.html`), with a live camera view and four reading modes: Candy Composer. Checked headless with drawn crackers only; not yet with a photo of real candy or on an iPad.

## The musical language

C major pentatonic, so almost any arrangement sounds musical.

| Note | Solfège | Candy |
|---|---|---|
| C | Do | Red |
| D | Re | Orange |
| E | Mi | Yellow |
| G | Sol | Green |
| A | La | Purple |

## How it works

1. **Photograph** the candy on the cracker (take a photo, or choose one).
2. **Identify** each candy: colour and position. Colour detection, not AI image recognition.
3. **Translate** into notes.
4. **Play** with a grand piano sound and adjustable tempo. A keyboard on screen shows the notes found.

## Games

- **A. Candy Composer:** Felix arranges candy however he likes; the page plays it.
- **B. Listen and Rebuild:** the page plays a short tune; Felix rebuilds it with candy.
- **C. Musical Translation:** the page shows notes or a short phrase; Felix lays it out in candy.

## Reading rule (convo v0.2)

- Colour sets the pitch. Left to right is the order; candy one above another plays together (one beat per column).
- Red is always middle C (C4). The other colours play just above it (D4, E4, G4, A4).
- A candy clearly under the middle C line plays just below (D3, E3, G3, A3). The line sits at the height of the red candy (of all candy if there is no red), can be dragged (C↕), and low notes can be switched off in ⚙️.

## Reading modes (0.3.0, ⚙️ What am I reading?)

- **Skittles:** red C, orange D, yellow E, green G, purple A, blue A (some packs have blue).
- **M&M's:** the same, with blue A (there is no purple) and brown a high C.
- **Surprise me, colours:** red C, orange D, yellow E, lime F, green G, teal A, blue B, purple high C, pink high D.
- **Surprise me, shapes:** colour ignored. Height is the note: higher is higher, the dashed line is middle C. Needs a gap between things.

## Sharing and building (0.5.0)

- **Link:** `index.html#t=<speed>-<beat>.<beat>…`; one character per note (midi 36 upward), `_` a rest. Nothing goes to a server: the part after `#` stays in the browser. A link from anyone is checked before use.
- **Sound file:** WAV made in the page; share sheet or save.
- **✏️ Build:** the tune stops following the picture. Keys add notes; ＋Chord joins the last one; – Rest; ⌫; a new photo adds to the end.

## Main page (built)

One page: 📷 Photo and 🎨 Try one (three drawn crackers), the picture with each candy ringed and labelled, the tune as a strip of beats, a two-octave keyboard, Play, Undo and speed. Tapping a candy changes its colour or takes it away; tapping an empty spot adds one. ⚙️ holds low notes, sound, How to read this, More music, Show errors, Notes for improvement, Version and About. The last tune is saved on the device and redrawn as a cracker (the photo is not kept).

## Code

- `js/core.js`: colour reader and note rules, no page code (`node tests/core_test.js`).
- `js/samples.js`: drawn crackers. `js/sound.js`: piano. `js/app.js`: the page. `js/notes.js`: notes box.
- `vendor/salamander/`: 12 piano notes (CC BY 3.0).
- `tools/learn.js` + `js/model.js`: learn candy colours from photos (`tools/README.md`). Not used by the page yet; waiting for real photos.
- Plain HTML, CSS and classic scripts; opens from a double-click and on GitHub Pages.

## Not built yet

Games B (Listen and Rebuild) and C (Musical Translation); colour calibration or a sensitivity slider; printable sheets (`research/ideas.md`); family database.

## Links to our other music apps (proposed)

A "More music" row in ⚙️: Athena's Musical Companion, Rhythm Sticks, Felix Gear Wars. Code to borrow is listed in `research/our music repos/what to borrow.md`.

## Research

`research/README.md` (101, 2026-12-24). Others are for ideas, not rules to follow.

## Database plan

None: everything stays on the device.

## Feedback plan

Notes for improvement box in ⚙️, saved on the device (`fsk_notes`).

## Controls plan

No movement or aiming, so `game_controls.md` does not apply.

## Palette

Pastel background, bold 3 px borders, offset shadows. The candy colours are the only strong colours.

## Risks still open

- A real graham cracker is tan, close to orange and yellow candy; the reader measures the tan and asks candy to be more vivid. Only tried on drawn pictures.
- Warm indoor light can pull red, orange and yellow together.
- A phone photo at an angle can make a row slope enough to read as low notes.

## Lessons to apply

Chosen for the family play track (the nursery's lesson index is not copied here). `smoke-test` checks each one before the first build is called done.

- W1 Clarify before building: convo v0.1 first.
- W7 Track set first: family play.
- W12 Keep the seed small: one page.
- W21 Versioned convo files, never compacted.
- F1 Frequent actions in fixed spots: Play and the gear never move.
- F2 Undo is a core mechanic: every candy correction can be undone.
- F3 Plain words with the real numbers: a "How to read this" note listing the notes found.
- F8 Show the answer after a game, with a clear Try again (games B and C).
- F9 Short labels: emoji and a short tag.
- F12 Light pastels, bold borders, tactile depth.
- P1 One gear, lower right.
- P2 Errors opt-in, at the bottom, behind ⚙️.
- P3 Hidden is not removed.
- P14 Pointer events for anything dragged on the photo.
- P15 Targets at least 48 px; `touch-action: manipulation`.
- H1 GitHub Pages for the page Felix uses on the iPad.
- H6 Classic scripts, so the page opens from `file://`.
- H8 Storage keys prefixed `fsk_`.
- H9 Web Audio built at page start, resumed on the first touch.
- L17 No family details or family photos in the repo.
- G1 Rules free of the page: detector and note mapping as plain functions.
- G5 Log every swallowed error to the opt-in panel.
- A10 Build number on every script link, shown on screen.
- A12 A positive control on every detector: each colour found on a known arrangement, and a wrong one rejected.
- T3 Zero JS errors; assert the numbers (candies drawn equals candies found).
