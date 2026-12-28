# Critical Chinese Reader (ShimmyCane/Critical-Chinese-Reader)

Purpose: help a person enter a writer's thoughts through the writer's own Chinese. English, pinyin and definitions are aids. The writer is the destination.

This repo is a public GitHub Pages app. It was graduated from the Index nursery; everything it needs is in this folder.

## Read first
1. `schematic.md`: design and requirements.
2. The latest file in `convo/`: the answers that decided the design.
3. `ai/brief.md` and `ai/lessons.md`: what was built and what was learned.
4. `version log.md`: what changed in each version.

How to run: open `index.html` (sample text; no build). Private texts need the published page or a local server, and the family sign-in.
Code map: `js/settings.js` (version, settings, errors) · `js/store.js` (everything kept: device, private tables, sync) · `js/draft.js` (pasted text to article, dictionary) · `js/voice.js` (notes dropped on the text) · `js/reader.js` (text, word panel, checks) · `js/app.js` (buttons, library, sign-in, notes).
Storage: texts in IndexedDB `ccr-text` (`js/store.js`), everything small in localStorage under the `ccr.` prefix. Long chapters draw only near the screen (`content-visibility`), so the place is re-aimed after scrolling.
Many chapters: cut into chunks of about 4,500 characters, one translator agent each, with one shared brief and name list; renumber paragraphs when joining, then make the names agree. A block with line breaks needs one `@` paragraph for each line.
Prepare a chapter: write a marked file and run `tools/prepare.py` (format in its header), then load the JSON into `ccr_articles`. Do this outside the repo or in `private/`.
Voice notes: "transcribe my notes" means run `tools/transcribe.py` (setup in its header). Never print or commit the words.
Check: `node tests/smoke.js` (sample, fake database). `--body <file>` looks at a real chapter; keep its screenshots out of the repo.
Database: `database.json`, `supabase/`. Tables use the `ccr_` prefix and live in the Family Supabase project (`twvqvutrcobedvuhnzxq`), registered in `app_table_registry` in the same migration. Dictionary: `tools/build_dict.py`. Before a merge: `version log.md` and the `?v=` links.
Skills: `review-notes-and-update` and `review-tickets` in `.claude/skills/`. Triage first; change code only after a yes from the owner.

## Project rules
- **Public repo.** No real names beyond a first name, no school or location details, no health details, no private documents, no secrets.
- **Essays are private unless Jimmy says otherwise.** No essay text, translation, title, author name or photo in this repo, including convo files, tests and screenshots. Work on them in `private/` (git-ignored). The repo holds only invented sample text.
- **Keys.** Browser code may hold the Supabase publishable key only. Never a service-role key or a password.
- **Licences.** `data/dict/` carries CC-CEDICT (CC BY-SA 4.0) and OpenCC (Apache-2.0) with their licence texts and `NOTICE.md`; `vendor/` carries pinyin-pro (MIT). Keep these with the code.
- The original text is never changed. Corrections go to pinyin, word breaks, translation and alignment.
- Record what the reader did ("looked up 3 times"), never a verdict ("does not know").
- Turning English off gives the space to the Chinese. Word tapping works in every mode.
- Privacy scan before each commit: nothing personal, no essay text, no secret keys.

## Checks
- `node tests/smoke.js`: sample text with a fake database.
- Headless check at 390 px, 768 px and 1180 px: no page errors, no horizontal scroll.
