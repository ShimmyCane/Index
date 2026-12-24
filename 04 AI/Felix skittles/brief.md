# Felix skittles: brief

Status: MVP 0.1.2 (2026-12-24; iPhone sound fix, and copy for checking). `03 Projects/Felix skittles/index.html`: Candy Composer. Drawn crackers only so far; no photo of real candy and no iPad yet.

## What it is

A candy piano for Felix. Skittles on a graham cracker are photographed, read by colour and position, and played on a piano. Website first, no iOS app for now. Design in `03 Projects/Felix skittles/schematic.md`.

## Decisions

- Colour sets the pitch; other projects are for ideas, not rules (convo v0.2).
- Red is always middle C. Other colours are just above it, or just below when placed clearly under the line (convo v0.2).
- Defaults from v0.1 suggestions, not yet answered: one beat per column, one cracker per tune, recorded piano, Candy Composer first, device only.

## Lessons to apply

W1, W7, W12, W21, F1, F2, F3, F9, F12, P1, P2, P3, P14, P15, H1, H6, H8, H9, L17, G1, G5, A10, A12, T3 (and F8 when games B and C are built). Listed in the schematic.

## Smoke test, 0.1.0 (headless Chromium, 1180, 768 and 390 px)

| Lessons | Check | Result |
|---|---|---|
| T3, A12 | zero errors; drawn and uploaded crackers give the expected notes; empty cracker and a blue candy give none | passed |
| G1 | `node tests/core_test.js`, 10 checks | passed |
| F2, P14 | undo after fix, add and line drag; line dragged by touch | passed |
| F3, P2, P3 | How to read this, errors and low notes in ⚙️ | passed |
| P15 | every control 48 px or more, except piano keys at phone width (26 px; the keys are mainly a display) | passed with that exception |
| H6, H8, H9, A10 | opens from file://; `fsk_` keys; engine built at start; `?v=0.1.0` on links, version in ⚙️ | passed |
| F1, P1 | gear lower right, clear of controls | passed |
| G5 | swallowed errors go to the opt-in panel | passed |
| F9, F12 | short labels, pastels, bold borders (by screenshot) | passed |
| W1, W7, W12, W21 | convo first (v0.1, v0.2 kept), family-play track, one page | passed |
| L17 | privacy scan; only drawn pictures in the repo | passed |
| F8 | answer and Try again | not yet: games B and C |
| H1 | live page | not checked before merge |

Not checked: real candy, real cracker, real light, iPad, sound by ear, printing on paper.

## 0.1.1 (2026-12-24): no sound on iPhone

Reported: sound works on PC, not on iPhone. The likely cause is the silent switch (not testable here); also found: a first tap on a piano key was silent under the iPhone's wake rule (reproduced in a simulation). Fixed both; ⚙️ has a Test button that shows the engine's state. Not yet confirmed on the iPhone.

## 0.5.0 (2026-12-24): share the tune

📤 sends a link (tune in the `#t=` part) or a WAV; ✏️ builds with keys, chords, rests, added photos. Jimmy asked for the link so the other person can continue. iPhone share sheet not yet tried.

## 0.4.0 (2026-12-24): wider camera, more notes, longer songs

Song length repeats the picture 1 to 8 times. Open question for Jimmy: should longer songs instead join several pictures?

## 0.3.1 (2026-12-24): blue Skittles

Some packs have blue; Skittles mode reads it as A. First picture of real candy (white tray): 2 blues had been skipped.

## 0.3.0 (2026-12-24): reading modes

Skittles, M&M's, Surprise me (colours or shapes). Jimmy suggests spacing things out so edges are clear; the page says so. Shapes: 9/9 on the one spaced picture, poor on piles (expected). M&M's and brown have no real photo yet.

## 0.2.0 (2026-12-24): first real pictures, live camera

Six photos taken of a screen (stock pictures), not real candy on a cracker. Reader went from 34/65 to 57/65 (the rest are piled or hidden candy). Orange reads red on a phone, dark purple looks maroon, a tan background had made it too strict. Added: smoothing, splitting touching candy, Live view with Snap. Not yet tried on an iPhone camera or real candy. The photos are not in the repo.

## Learning from photos (2026-12-24)

Jimmy will send photos of real Skittles to improve photo reading. Built: `tools/learn.js` (read, check, learn, score) and `js/model.js`. On drawn stand-ins only: learned 24/24, fixed rules 23/24, each photo scored without itself. Next: get about 5 photos, label them, see where the rules fail, then decide what the page should use. Photos never go in the repo.

## Research (2026-12-24)

`03 Projects/Felix skittles/research/`: what others do, our music repos to borrow from, sound libraries, ideas. A separate synthesizer project is wanted later (`research/synthesizer/later synth project.md`); not started.

## Next

1. Try it on the iPad with real candy on a real cracker. Send the notes from ⚙️, or say what was read wrong.
2. Tune the colour reader from those photos (keep real photos out of the repo).
3. Games B and C.
