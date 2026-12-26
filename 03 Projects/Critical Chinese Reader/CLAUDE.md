# Critical Chinese Reader

Purpose: help a person enter a writer's thoughts through the writer's own Chinese. English, pinyin and definitions are aids. The writer is the destination.

- **Schematic:** `schematic.md` (design and requirements)
- **Convo:** `convo/` (Q&A rounds, never compacted)
- **AI notes:** `04 AI/Critical Chinese Reader/` (`brief.md`, `lessons.md`)
- **Shared conventions:** root `CLAUDE.md` (public repo, privacy)

How to run: open `index.html` (sample text; no build). Private texts need the published page or a local server, and the family sign-in.
Code map: `js/settings.js` (version, settings, errors) · `js/store.js` (everything kept: device, private tables, sync) · `js/draft.js` (pasted text to article, dictionary) · `js/voice.js` (notes dropped on the text) · `js/reader.js` (text, word panel, checks) · `js/app.js` (buttons, library, sign-in, notes).
Storage: texts in IndexedDB `ccr-text` (`js/store.js`), everything small in localStorage. Long chapters draw only near the screen (`content-visibility`), so the place is re-aimed after scrolling.
Many chapters: cut into chunks of about 4,500 characters, one translator agent each, with one shared brief and name list; renumber paragraphs when joining, then make the names agree. A block with line breaks needs one `@` paragraph for each line.
Prepare a chapter: write a marked file and run `tools/prepare.py` (format in its header), then load the JSON into `ccr_articles`. Do this outside the repo or in `private/`.
Voice notes: "transcribe my notes" means run `tools/transcribe.py` (setup in its header). Never print or commit the words.
Check: `node tests/smoke.js` (sample, fake database). `--body <file>` looks at a real chapter; keep its screenshots out of the repo.
Database: `database.json`, `supabase/`. Dictionary: `tools/build_dict.py`. Before a merge: `version log.md` and the `?v=` links.

Project rules:
- **Essays are private unless Jimmy says otherwise.** No essay text, translation, title, author name or photo in this repo, including convo files, tests and screenshots. Work on them in `private/` (git-ignored). The repo holds only invented sample text.
- The original text is never changed. Corrections go to pinyin, word breaks, translation and alignment.
- Record what the reader did ("looked up 3 times"), never a verdict ("does not know").
- Turning English off gives the space to the Chinese. Word tapping works in every mode.
