# Felix skittles: working notes

This repo stands alone. Everything the work needs is in this folder.

## What it is

A candy piano for Felix. Plain HTML, CSS and JavaScript, no build step, GitHub Pages. Website first, no app store version yet.

- `index.html`: the page. `js/core.js` holds the rules for reading candy (the colour rules, the shape finder, notes, tune links). `js/app.js` is the page. `js/sound.js` is the piano. `js/samples.js` draws practice pictures.
- `schematic.md`: the design, with the note for each colour in each mode.
- `convo/`: questions and answers, one file per version. `convo v0.1.md` and `v0.2.md` are the record.
- `ai/brief.md`: what has been decided. `ai/lessons.md`: what went wrong and what to remember.

## Rules for this repo

- The repo is public. Treat every commit as published.
- Never commit family or personal details: real names beyond a first name, school or location, health details, credentials, private documents. Photos of real candy and of people stay out of the repo; use a `private/` folder, which git ignores.
- Never commit secret keys. This app has no database and no keys.
- Convo files are public too. Keep personal details out of them.
- Never rewrite an old convo. Start `convo vX.Y.md` for new questions.
- Keep every file the page loads inside this folder. Copy in any shared code with its licence rather than linking out.
- If unsure whether something is private, ask before committing.

## Design rules (for Felix, and for the adults who set it up)

- Light pastel colours, bold dark outlines, large buttons (48 to 68 px tall).
- The settings gear sits in the lower right. Errors appear at the bottom, behind a "Show errors" switch in the gear. Nothing is forced on screen.
- Sound is made in the page with Web Audio, from the bundled piano samples. iPhone needs the audio session set to playback, and the sound woken on a finger going up, not down.
- Saved data uses the `fsk_` prefix on the device only.

## Before a merge

1. Bump `VERSION` in `js/app.js`.
2. Set the same `?v=` on every script and style link in `index.html`.
3. Tint the page background (`--paper` in `css/app.css`) slightly.
4. Add a row to `version log.md`, and a line under Version in the gear.
5. Run `node tests/core_test.js` and `node tests/learn_test.js`. In a browser, check 390, 768 and 1180 px wide: no page errors, no sideways scroll, the buttons on one row, and the sound plays on the first tap.
6. Update `ai/brief.md` and append to `ai/lessons.md`.
