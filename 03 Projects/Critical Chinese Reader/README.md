# Critical Chinese Reader

A reader for a writer's own Chinese. English, pinyin and definitions are aids that can be put away; the writer is the destination. Plain HTML, CSS and JavaScript, no build step, GitHub Pages.

- **Live:** https://shimmycane.github.io/Critical-Chinese-Reader/
- **Sample text only** in this repo. Private texts live in a private database and on the device, and need the family login.
- **Modes:** Compare, Chinese and Pinyin are one reader with settings. Word tapping works in every mode.
- **Notes:** voice, spoken or typed notes dropped on a word, a sentence or a paragraph.

Graduated from `ShimmyCane/Index`, `03 Projects/Critical Chinese Reader`, on 2026-12-28.

## Run it

Open `index.html` in a browser (the sample text opens with no server). Private texts need the published page or a local server, and the family sign-in. Tests: `node tests/smoke.js`.

## Files

- `index.html`, `css/`, `js/`: the reader. Script order is in `index.html`.
- `data/sample.*`: invented sample text.
- `data/dict/`: dictionary files built from CC-CEDICT. See `data/dict/NOTICE.md` for licences.
- `vendor/`: pinyin-pro (MIT), with its licence file.
- `tools/`: scripts for preparing texts, voice transcription and the dictionary. Run them outside the repo or in `private/`.
- `supabase/`: the SQL for the `ccr_` tables and voice notes, with rolled-back tests.
