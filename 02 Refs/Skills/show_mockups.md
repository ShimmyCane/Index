# Show mockups

Purpose
Show every screen of a web app to the owner, so they can review the whole thing before it goes further. Used for the Massage Map first; works for any nursery page. Show the screens with realistic sample data, at phone and tablet size, and keep the owner in charge of merging.

Rules
- Show, don't merge. Never merge a PR as part of this skill. Wait for the owner's review and comments.
- Use sample data only in a fresh browser context. Never write sample data to anyone's device or database.
- Names come from the app's database when the app has one; in mockups use the same rows as the database's seed file (a fixture), so the names shown are the real ones.
- Capture at phone (390 x 844) and tablet (768 x 1024), at two times the device pixel ratio, because the owner reads them on a screen.
- Include the empty state, the names-not-loaded state, the second language, the settings panel, and any older version kept for reference.

Steps
1. Make sure the app's tests folder has `mockups.js`, `mockup_sheets.py` and the fixture. For the Massage Map these are in `03 Projects/Massage Map/tests/`.
2. Capture: `cd "<app>/tests" && node mockups.js <out-folder>` (set `CHROME_PATH` to a Chromium binary if Playwright's browser is not installed).
3. Sheets: `python3 mockup_sheets.py <out-folder>` writes overview sheets (phone 1 and 2, tablet 1 and 2, the older version).
4. Send the sheets to the owner with a caption that says what each one shows. Say which screens are sample data.
5. Note anything you saw that looks wrong (for example dots too small to tap), but do not fix it unless asked.
6. Stop there. Do not merge, publish or post. Wait for the owner's review and comments.

Output
- One folder of PNGs per run, named `phone-N-…`, `tablet-N-…`, `v1-…`, plus the overview sheets.
- A short list of the screens, what each shows, and anything that needs the owner's decision.
