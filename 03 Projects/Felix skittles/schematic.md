# Felix skittles

Track: A. Family play (kids' game, iPad first).

Purpose: Felix arranges Skittles on a graham cracker, takes a photo, and the page plays them on a piano.

Status: idea (2026-12-24). Nothing built yet. Waiting on `convo/convo v0.1.md` and `v0.2.md`.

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

## Reading rule

- **Decided (convo v0.2):** colour sets the pitch.
- Working assumption (to confirm, v0.2 question 1): left to right is the order; height does not change the note; candies one above another play together.
- If height is later given a job, it has to be measured against the cracker's edges, not against the other candies.

## Main page (proposed)

One page: the photo with each candy found ringed, the piano keyboard, Play, tempo and Undo. Tap a ring to change its colour. The game switch and everything else go in ⚙️.

## Technical plan (proposed)

- Plain HTML, CSS and classic scripts, no build step; opens from a double-click and on GitHub Pages.
- Photo through the file picker (take or choose), which works offline. A live camera view can come later.
- The photo is read on the device and never leaves it.
- Detection and note mapping kept apart from the screen, so they can be tested without a browser.
- Test library of synthetic arrangements (drawn candies, cracker texture, uneven light) before real photos.
- Sound: Web Audio API; piano source in convo v0.1 question 5. Suggested: the 12 recorded notes in `research/synthesizer/vendor/salamander/` (CC BY 3.0, keep the credit on the page), copied into the app at the first build.
- Storage on the device, keys prefixed `fsk_`.

## Links to our other music apps (proposed)

A "More music" row in ⚙️: Athena's Musical Companion, Rhythm Sticks, Felix Gear Wars. Code to borrow is listed in `research/our music repos/what to borrow.md`.

## Research

`research/README.md` (101, 2026-12-24). Similar toys often use height for pitch; we use colour (convo v0.2). Printable sheets (cracker card, candy music sheet) are in `research/ideas.md`, not yet in scope.

## Database plan

None for the first build (convo v0.1 question 7).

## Feedback plan

Notes for improvement box in ⚙️ (`/feedback-notes`), saved on the device.

## Controls plan

No movement or aiming, so `game_controls.md` does not apply.

## Palette

Pastel background, bold 2.5 to 3.5 px borders, offset shadows. The candy colours are the only strong colours.

## Risks to test early

- A graham cracker is tan, close to the orange and yellow candies.
- Warm indoor light pulls red, orange and yellow together.
- Shine on a candy can read as a gap or a second candy.

## Lessons to apply

Chosen from `04 AI/lessons_index/` (family play track). `smoke-test` checks each one before the first build is called done.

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
