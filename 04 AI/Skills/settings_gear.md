# Settings Gear (⚙️)

Purpose
One consistent ⚙️ button and drawer for every kids' iPad app and nursery web app. It holds the options, the opt-in error panel, the database check and any page links, so the main play area stays clean. Compiled from the ⚙️ work in Adventure, Felix Maze, Make 3D and Chinese Character Sudoku. Use it with `ipad_website.md` (layout and look) and `04 AI/Skills/supabase_setup.md` (database rules).

When to use
- Any app that has options, modes, or a secret or secondary control.
- Any app that talks to a database or loads remote data (adds the status pill and database check).
- Any app that prints (the ⚙️ must not print).

---

## 1. The button

- Fixed in the lower right: `right: 18px; bottom: calc(18px + env(safe-area-inset-bottom))`.
- Round, 64–68 px, large emoji `⚙️`, `aria-label="Settings"`, `aria-expanded`, `aria-controls` pointing to the drawer.
- Put a second floating control in the lower left (Chinese Character Sudoku's "▶ 笔顺" button), never a third. Give the two corners the same bottom offset.
- Reserve bottom padding in the footer or content so the gear never covers a status chip or the last control (Make 3D lost its model-check chip under the gear until the footer had room).
- Hide the gear and drawer in print: `@media print { .gear, .drawer, .errors { display: none !important; } }`. Felix Maze's answer key sits in ⚙️ and must not print.
- Add `[hidden] { display: none !important; }`. A `display:flex` rule otherwise overrides the `hidden` attribute.

## 2. The drawer

- Closed by default. Opens above the gear as a card (`bottom: 100px; width: min(360px, 92vw); max-height: 70vh; overflow-y: auto`).
- For many settings (about ten or more), use a full-height side sheet instead (Chinese Character Sudoku: `right:0; top:0; bottom:0; width:min(420px,100vw)`).
- Include a close button (✖, 48 px or more) in the header.
- Every control is 48 px high or more. Labels are plain words, with a short sub-hint where the choice needs one ("放对马上变绿", "关：看不到淡淡的字").
- Order, top to bottom (the standard for every ⚙️ panel). Leave out any section the app doesn't need, but keep the order of the rest:
  1. **Quick description.** One or two plain sentences: what the thing is and how to use the panel. No header box.
  2. **Controls (toggles).** Everything that changes how the game is played or steered: the mode or game switch (hash routes such as `#v1`, `#v2`, remembered), the plane or character, difficulty, the camera view, the steering method, reload buttons with their hint, and "New …" to start again. Segmented buttons (see §3).
  3. **Other toggles.** Everything else that is switched or tuned, each as a nested group in this order where it applies: safety, display, sound (with its sliders), opponents, pages (links to the app's other pages, leaving out the current one), the **family database** (sign-in, check, sign out), and last **Show errors** (a checkbox).
  4. **Notes.** The notes-for-improvement box (see `02 Refs/Skills/feedback_loop.md`), with its identifier index nested inside.
  5. **Version.** The app's version, and the changelog if there is one.
  6. **Archived.** Links to earlier versions (for example V1), only when there are any.
  7. **About.** How it is built, the credits and the licence notes, last.
- Anything hidden from the screen must stay reachable here. Never remove a feature just to save space (`ipad_website.md`).
- Say which settings restart the current item. Changing a setting that changes what is shown (for example, the tracing guide) starts that character again. Say so in the row's hint.

## 3. Options as segmented buttons

- One settings object, saved to localStorage in a try/catch. Each `.seg` has a `data-key`, and each button has a `data-v`.
- Render the drawer from that object after every change (`renderSettings()`). Don't keep a second copy of the state in the DOM.
- Store booleans as `0`/`1` in the buttons so the same code handles them all.
- A saved value from an older version may not match a new option. Fall back to the default for any key that is missing.

## 4. Errors: opt-in, at the bottom

- One `logError(message)` function. It appends to a list whether or not the panel is shown, so turning "Show errors" on reveals what already happened.
- The panel sits at the bottom, behind the "Show errors" toggle, and never at the top. `left: 16px; right: 100px` keeps it clear of the gear. Max height 30vh, scrolls.
- Empty state: "No problems so far." Never force errors on screen.
- Catch page errors too (`window.addEventListener('error', …)`).
- Offline is not an error. If the database can't be reached, say "this device only" in the status line, not an error on every load (Felix Maze).

## 5. Database block (apps that use Supabase)

- A header status pill outside the drawer: `💾 this device` · `☁️ synced` · `⚠️ check`. Tapping it opens the drawer.
- Check database pings each table the app uses and prints ✅/❌ per table. Add the same check to a `_logError` panel. An empty result with no error usually means row-level security, so the check should say so.
- Only the publishable key appears in browser code. Sign-in uses the family account when the app shares a login.
- Sign-in and Sync stay in the drawer. The app never prompts for sign-in in the play area.

## 6. Narrow screens

- On iPad portrait or a phone, the play area comes first and the drawer scrolls over it. Don't let the panels above the play area push the play area out of view (Make 3D).
- Check the gear against controls at 390 × 844, 768 × 1024 and 1180 × 820.

## 7. Starter (copy and rename)

```html
<button class="gear" id="gear" aria-label="Settings" aria-expanded="false" aria-controls="drawer">⚙️</button>
<aside class="drawer" id="drawer" hidden>
  <div class="drawerHead"><h2>Settings</h2><button class="mini" id="closeDrawer" aria-label="Close">✖</button></div>
  <div class="setting"><label>Sound</label>
    <div class="seg" data-key="sound"><button data-v="1">On</button><button data-v="0">Off</button></div></div>
  <label class="toggle"><input type="checkbox" id="showErrors"> Show errors</label>
</aside>
<div id="errorsPanel" class="errorsPanel" hidden></div>
```

```js
const KEY = 'app.settings';
const DEFAULTS = { sound: 1, showErrors: false };
let settings = { ...DEFAULTS };
try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
const errors = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} };
function logError(msg) { errors.push(new Date().toLocaleTimeString() + '  ' + msg); renderErrors(); }
function renderErrors() {
  const box = document.getElementById('errorsPanel');
  box.hidden = !settings.showErrors;
  box.textContent = errors.length ? errors.join('\n') : 'No problems so far.';
}
function renderSettings() {
  document.querySelectorAll('.seg').forEach(seg => {
    const v = String(settings[seg.dataset.key]);
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  document.getElementById('showErrors').checked = !!settings.showErrors;
  renderErrors();
}
const gear = document.getElementById('gear'), drawer = document.getElementById('drawer');
const setOpen = open => { drawer.hidden = !open; gear.setAttribute('aria-expanded', String(open)); };
gear.addEventListener('click', () => setOpen(drawer.hidden));
document.getElementById('closeDrawer').addEventListener('click', () => setOpen(false));
document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
  const v = b.dataset.v;
  settings[b.parentElement.dataset.key] = (v === '0' || v === '1') ? +v : v;
  save(); renderSettings();
}));
document.getElementById('showErrors').addEventListener('change', e => { settings.showErrors = e.target.checked; save(); renderErrors(); });
window.addEventListener('error', e => logError(e.message));
renderSettings();
```

```css
[hidden] { display: none !important; }
.gear { position: fixed; right: 18px; bottom: calc(18px + env(safe-area-inset-bottom)); width: 68px; height: 68px;
  border-radius: 50%; font-size: 32px; z-index: 30; background: #ffe9a8; border: 3px solid #2f2d3d;
  box-shadow: 0 4px 0 #2f2d3d; cursor: pointer; }
.drawer { position: fixed; right: 18px; bottom: 100px; width: min(360px, 92vw); max-height: 70vh; overflow-y: auto;
  z-index: 40; background: #fffdf7; border: 3px solid #2f2d3d; border-radius: 20px; box-shadow: 0 6px 0 #2f2d3d; padding: 14px; }
.setting { padding: 10px 0; }
.seg { display: flex; gap: 8px; }
.seg button { flex: 1; min-height: 52px; border: 3px solid #2f2d3d; border-radius: 16px; background: #fff;
  font-size: 18px; font-weight: 700; cursor: pointer; }
.seg button.on { background: #bfe8d2; }
.toggle { display: flex; align-items: center; gap: 10px; min-height: 48px; font-weight: 700; }
.errorsPanel { position: fixed; left: 16px; right: 100px; bottom: 16px; max-height: 30vh; overflow: auto; z-index: 25;
  background: #fff0ee; border: 3px solid #2f2d3d; border-radius: 16px; padding: 8px 12px; font: 14px monospace; white-space: pre-wrap; }
@media print { .gear, .drawer, .errorsPanel { display: none !important; } }
```

## 7b. Notes for improvement (every page with a ⚙️)

- A 📝 Notes for improvement group in the drawer: a text box, a Save button that attaches the current screen's identifiers, sort buttons (time, status, sub-project), status buttons (open, done, closed), an identifier index, and Copy all notes.
- Notes are saved on the device first. They go to the family table `gen_notes` only when signed in (see `02 Refs/Skills/feedback_loop.md`, the general notes table).
- Identifiers are a short code per value (HP, TIME, ALT). Each project keeps its own list and writes the values at the time of the note.

## 8. Checks before calling it done

Run in a headless browser (Chromium at `/opt/pw-browsers/chromium` with `--no-sandbox`), then say what was not tested on a real iPad.
- Open and close the drawer. The gear keeps working after a page reload.
- Each segmented option changes the app and survives a reload.
- Show errors off → no panel. Turn it on → earlier errors appear. Zero console errors.
- The gear does not cover a control or chip at 390 × 844, 768 × 1024 and 1180 × 820.
- Print preview hides the gear and the drawer.
- Database apps: "Check database" lists each table; a signed-out run says "this device only", not an error.
- Version log: the newest line matches `VERSION` and the `?b=` labels, and the bump is in the same commit as the change.

## Sources (pattern learned in)
- Adventure: ⚙️ with page links, Show errors, Check database, Sign out. `js/common.js` `buildChrome()`.
- Felix Maze: ⚙️ with the sweet-spot faces, answer key (JPEG), sync, errors, print hidden. `js/common.js` `init()`.
- Make 3D: ⚙️ with axis, ground, display and units settings; footer padding; narrow-screen order.
- Chinese Character Sudoku: game switcher in ⚙️ (hash links), segmented settings, data-driven rows, side sheet, lower-left button.

## Page links in the drawer (added 2026-11-23)
- Put page links under their own heading, after the option buttons, so they read as part of the panel.
- Style each link like the option buttons (same padding, border, radius and weight), so it does not look like a separate control.
- Encode spaces in the path (`01%20Planning/page.html`) and check the target exists before the change is merged.
- Keep the Show errors toggle last, as before, so a link never sits between an option and its error control.

## 8. Family database, notes and version log (from Listen to Dad, 2026-12-08)

Use these three panels in any family app that talks to the family database. They sit in the drawer in the order in §2: family database under "Other toggles", then Errors, then **Notes for improvement**, then **Version log**.

**Family database panel**
- A closed `<details>` titled "Family database". It holds the sign-in form (email, password, Sign in) and, once signed in, Sync now, Check database and Sign out. The panel says in plain words whether this is "this device only" or "signed in".
- Plain fetch with the publishable key only (copy `js/family.js` from `03 Projects/Listen to Dad/`). The password is sent once, is cleared from the field after the attempt, and is never stored. The session token lives in `sessionStorage` (this tab only).
- A sign-in is linked to one family member by hand (a `<app>_members` row, as in Massage Map and Listen to Dad). A sign-in that is not linked says so in the panel ("Ask Jimmy to link it") and writes nothing.
- While signed in, people, names and icons come from the family database. The add and remove controls are hidden, and a hint says where the names come from.
- Sync: upload the local list and this person's recordings, then pull the shared list and everyone's recordings. Sync is disabled until the sign-in is linked.
- Check database: one line per table, ✅ reachable or ❌ with the error. An empty result with no error usually means row-level security: say so.

**Notes for improvement (panel)**
- A `<details>` titled "Notes for improvement": a text box, Save note, a filter (Open or All), and the list.
- Saved on the device first. When signed in, also sent to the family table `gen_notes` (project name in `project`, the screen in `item`, the app version in `version`). The identifier is `<slug>-<time>-<rand>`, so no counter is needed. Mark a note "· sent" in the list only after the database accepts it.
- Note text is the tester's own words. Never edit an id or a time.

**Version log (panel)**
- A `<details>` titled "Version log", showing the current version and a list (newest first): version, date, one line of what changed. Keep the list in the app's `js` file, next to `VERSION`, and add a line in the same change that bumps the version.
- **Every merge bumps the version.** Any pull request that changes what the app does (code, styles, content, data rules) adds one line to the log and bumps `VERSION` and the `?b=` label on the page's CSS and script links in the same commit. Docs-only and skill-only changes do not bump it.
- The version in the panel, the `?b=` labels and the log's newest line must match. Check all three before the PR is marked ready.
- Each log line says what the person can now see or do, in plain words, not the commit title.

**Lessons from Listen to Dad**
- A panel closed by default hides its buttons from the owner and from tests. A test that clicks a hidden control times out, so the test must open the panel first. Open the panel for anything used often.
- Sign-in belongs in the drawer, never in the play area (see §5).
- Test the database path against a mocked network (intercept the project's URL), not the live database: sign-in, the names, an upload to the member's own folder, a download of someone else's clip, the check, and a note. Then say the real sign-in was not tried.
