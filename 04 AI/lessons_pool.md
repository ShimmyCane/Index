# Lessons Pool

Consolidated lessons learned across seed projects. Each lesson names the projects it came from only as a source, not as a link to their private data. Read this before starting a project. Add to it with `/update-lessons-learned`.

Companion files: `patterns.md` (reusable patterns and template candidates), `Personal Preferences/jimmy_preferences.md` (design and workflow preferences), `Tools/` (environment notes).

---

## 1. Process

1. **Clarify before building.** Numbered questions in a convo file, answered in one or two rounds, got a seed to an MVP in one pass. Projects built without a Q&A round needed the most rework. _(Moment)_
2. **Verify on the real thing before calling it done.** Check the live data schema, the real browser and the real device. Test the rendered page, not only the engine: a project's engine tests passed while its viewer was blank, because the render was never called after the model loaded. A headless screenshot after each change catches this. Keep the same check for rendering errors and sideways scrolling. "Not browser-tested" is the most common open item across briefs. Every "it doesn't work" round traced back to an unchecked assumption. _(Allowances, Moment, Coins, Family Habits)_
3. **Say what was not verified.** A brief should separate verified from unverified. A synthetic-data test can't prove a real login works. _(Allowances, Family Accounting)_
4. **Feedback works best as numbered wishes and bugs**, one convo file per round. _(Moment)_
5. **Q&A in versioned convo files, never compacted.** When a decision is superseded, mark it in the brief rather than rewriting history. Keep one current schematic or brief so outdated requirements don't come back. _(Family Accounting)_
6. **Seeds feed seeds.** Reuse style and lessons from the closest earlier project on purpose. _(Family Habits → Moment, Allowances → Family Habits)_
7. **Respect dropped features.** If the user removed something, don't re-add it. _(Allowances)_
8. **Mark larger drafts as drafts; merge small reviewed changes straight away** (item 16). _(Speech Therapy, Jimmy 2026-11-22)
9. **Finish line for seeds, and one status line.** Give each project one status: idea → MVP → device-tested → in use → spun out or retired. Keep it in one place, tied to the version file: schematic, brief and index drifted apart within days on three projects. Update the status line in the same commit as the version bump. _(Planning reviews, Make-3D x Construct, Mind Palace)_
10. **Keep the seed small.** Projects leave the nursery when mature. Don't grow a seed into a second product here.
11. **Ask "What should never happen in this tool?"** in every first convo round. It surfaces privacy and IP limits early. _(Shimmy Specs)_
12. **Lessons from past work, never the past work.** When Jimmy draws on an old or office project, commit only the general lesson. Nothing that identifies the project goes in text, scripts, GitHub or a database. Sketch/test projects and Jimmy's own projects are the exception. _(Shimmy Specs)_
13. **Hand-off lists for a smaller model.** When a cheaper model will build from a plan, split it into a design file plus an ordered task list with a check per task, rules up front, a "don't invent content" line, and a place to park questions. _(Shimmy Specs)_
14. **Keep a disliked mechanic, and add alternatives behind a switch.** The first one stays, and Jimmy can compare. _(Chinese Character Sudoku)_
15. **Ask which unit the user means before building a bias.** "Recently learned" meant the last 60 characters, not words. _(Chinese Character Sudoku)_
16. **Small changes merge straight away for review.** When work is done in the cloud session and Jimmy reviews on the GitHub Pages site, commit, push, open a PR and merge each small change, so the live page shows it. Offline work in VS Code does not need a merge per step. _(Jimmy, 2026-11-22)
17. **A rule that never fires is not a test.** Build a case with known inputs whose result must hit the rule (for example, a score that must land on exactly 75%). Without it, a warning can be wired wrong and still pass. _(Drafting)_
18. **Refuse, do not half-apply.** Replay an edit before saving it. A refused edit shows its fix hint and changes nothing. Treat AI replies as untrusted until ids and scores are checked. _(Make-3D x Construct)_
19. **Answer pages beat inline answers for decision rounds.** Turn a convo round into a page with suggested options (recommended one marked), an "Other, in my own words" choice, and a saved answer per question. Claude reads the answers back from the store and copies them into the convo file, which stays the record. Jimmy's reaction: "I love this approach." _(Future Architect, round 5, 2026-12-01; pattern in `02 Refs/Workflow/convo answer page.md`)_
20. **Walk the readers, not only the pages, before you write a choose-your-adventure.** A checker that walks every reachable (page, stats) state finds dead choices, unreachable pages and knots with no way on; a page-by-page check misses them. Keep ends to a few kinds, with no ending everyone can reach. _(Felix Gear Wars Book 4, `tools/cyoa/LESSONS.md`; applied to Future Architect, 2026-12-02)_

21. **Pen input is intent, not a trace.** Stylus strokes from a tablet carry wobble, doubled passes and stray taps. Read each shape for what it is meant to be and redraw it, rather than tracing the raw strokes. Count the duplicates first. _(Drafting, 2026-12-08)_
22. **Check the file after a rename.** A renamed output can leave the old file in place, and a check or render then reads the stale one. Confirm the filename and the entity or row count of what you read, each time an output name changes. _(Drafting, 2026-12-08)_

## 2. Designing for kids on iPad

1. **Explain in plain words, with the real numbers.** A "how to read this" note with worked arithmetic beats a clever chart or a terse label. _(Coins, Primes 01)_
2. **Show the whole solution space**, not a slice with variables held fixed. Pick two axes and solve the rest, so every solution shows as a point. _(Coins)_
3. **Don't spoil the answer in prompt text.** Keep prompts neutral until the child has done the reasoning. _(Primes 01)_
4. **Keep frequent actions in fixed positions.** A consistent spot for common actions (for example, the escape option on the right) gives children a reliable mental map. _(Primes 01)_
5. **Animate to explain change.** Sorting, growing, or a clear cause-and-effect animation (for example, a predator taking prey) makes the rule visible. Leave the result on screen afterwards. _(Coins, Primes 01, Row Boat)_
6. **Undo as a core mechanic.** A prominent Undo built on full state snapshots makes experimenting safe. _(Felix Checkers, Row Boat)_
7. **Fewer, more distinct options.** When the user prunes choices, cut them literally. Don't bring back dropped options. _(Coins)_
8. **Panels toggle, they don't replace.** Stacked, multi-open panels with +/− beat tabs that overwrite each other. _(Coins)_
9. **Lock the size of swapping content** so layouts don't jump. A fixed card or deck height fixed a "cards don't update" report. _(Coins, Primes 01, Moment)_
10. **Use short, distinct labels.** Long names clutter small chips. Pair an emoji with a short tag. _(Row Boat)_
11. **Fix small wording for children:** plurals ("1 coin"), visible counts, and visible states. _(Coins)_
12. **Use Web Audio for sound effects** instead of audio files that can fail to load. _(Felix Checkers, Family Habits)_
13. **Touch and layout basics:** targets at least 48px, safe-area insets, `touch-action: manipulation`, no pinch-zoom on the game surface. _(Felix Checkers, Family Habits)_
14. **Use the right layout for the device.** Vertical river flow gave a boat more horizontal room; a 70–75% stage width kept multi-seat puzzles from feeling cramped. _(Row Boat)_
15. **Balance mechanics symmetrically.** When adding a special piece to one side, give the other side a matching piece in a rotated position. _(Felix Checkers)_
16. **Keep the answer visible** after a game ends, and give a clear "Try again". _(Row Boat, Felix Checkers)_
17. **Keep the controls sticky in a two-column layout.** Auto-scrolling a column to the bottom pushed the character buttons out of view. Make the controls sticky and scroll only the new item into view. _(Adventure)_
18. **Use pointer events, not HTML5 drag-and-drop, on iPad.** A ghost tile follows the finger, `elementFromPoint` finds the drop cell, and a small threshold separates a tap from a drag. _(Chinese Character Sudoku)_
19. **Update a status in place.** Re-drawing a whole panel on each save drops focus from text being typed; update only the status light. _(Shimmy Specs)_

## 3. Layout, SVG and CSS

1. **Use `viewBox` only, and size SVG with CSS on a wrapper.** Never also scale coordinates in JS, which double-scales. _(Primes 01, Moment)_
2. **Compute geometry once and reveal parts of it.** Quiz or reveal modes should toggle visibility of pre-computed nodes, so nothing moves. _(Primes 01)_
3. **Anchor the root element at a fixed point** so partial and full views line up. _(Primes 01)_
4. **Grid columns need `minmax(0, 1fr)`.** A wide table inside a grid column makes the column grow to fit it, and the phone page scrolls sideways even though the table's own wrapper scrolls. Use `minmax(0, 1fr)` and let the wrapper do the scrolling. _(Planning review page, 2026-11-22)_
4. **Rotate SVG groups around their center** with `transform-box: fill-box; transform-origin: center`. Keep fixed pointers outside the rotating group. _(Moment)_
5. **A pointer inside the SVG** can be a plain polygon after the rotating group, so it doesn't rotate with the wheel. Keep points inside the clip circle. _(Moment)_
6. **CSS beats SVG presentation attributes.** Color through classes or `style.fill`, or the CSS rule silently wins. _(Primes 01)_
7. **CSS grid columns need `minmax(0, 1fr)`**, and inputs need `width: 100%`, or wide content pushes the track off the screen. _(Quick Detail)_
8. **Use CSS `transform` for animated movement**, not the SVG `transform` attribute, so it can transition. _(Coins)_
9. **Hide controls with `[hidden]{display:none}`** too, because `display:flex` overrides the `hidden` attribute. _(Coin Club in Coins)_
10. **Hand-written SVG charts are enough** for dependency-free dashboards. Check both empty and non-empty data in a browser. _(Family Accounting)_
11. **Draw all faces of 3D canvas shapes**, tinting back faces, instead of culling. Culling leaves holes in spiky shapes. _(Coins)_
12. **Check the whole page, not just the picture.** Start and finish marks outside a maze pushed into the title and footer. Run a layout check in the generator. _(Felix Maze)_
13. **In a fixed-height flex column, set `flex-shrink: 0`** on children or text boxes, or they clip. _(Felix Maze)_
14. **Decode hash routes.** A route with spaces arrives percent-encoded (`%20`); decode it in the router. _(Shimmy Specs)_

## 4. Structure and content

1. **Separate content from the engine.** Keep questions, scenarios and catalogs in JSON next to a generic engine, so new content doesn't need new code. _(Test Bank, Moment, Row Boat, Family Habits)_
2. **Keep question content separate from the knowledge map**, linked by stable IDs in both directions. Topic names can change; IDs shouldn't. _(Test Bank)_
3. **Content QA is its own discipline.** Validate JSON, unique IDs, answer keys, and sources. A question app can look polished while holding weak content. _(Test Bank, Reader Level Test)_
4. **Make every answer key traceable to the passage or reasoning** behind it. _(Reader Level Test)_
5. **Use short, separate passages** rather than one long passage with many questions, for early readers. _(Reader Level Test)_
6. **Keep relative paths** in repo-facing docs. Absolute machine paths don't work on other machines. _(Test Bank)_
7. **Split single-file apps into css and js** once they grow. Top-level registries that reference functions must live in the last-loaded script. Replace blocks by exact line ranges with a script, and re-run every renderer afterwards, because block splices can silently drop small helpers. _(Coins)_
8. **Save the source of a finished decision at import time.** Store statement or observation evidence when it arrives, rather than rebuilding it later. _(Family Accounting)_
9. **Test the full path, not just parsers.** Ingestion through to the report catches missing persistence and carry-forward errors. _(Family Accounting)_
10. **Be explicit about sign and coverage semantics** in any chart of totals. State what counts, what is excluded, and how partial data is shown. _(Family Accounting)_
11. **Pick the chart for the question.** A pie answers "what made up this year?"; grouped bars or lines answer "how did it change?" _(Family Accounting)_
12. **Make decisions on a single source of truth.** A PDF or DXF writer or other output should come from one primitive list in real units, so every output matches. _(Quick Detail)_
13. **Record relationships when they're created**, not guessed later. A leader tip that records its exact target beats a proximity guess. _(Quick Detail)_
16. **Allow button rows to wrap at phone width.** A five-tab row pushed the page sideways at 390 px until `flex-wrap: wrap` was added. Check every new page at phone width in a headless run. _(What to Cook)_
17. **Check the test order before blaming the page.** A "0 cards" result came from a test that switched tabs in the wrong order. _(What to Cook)_
18. **One paste file per table, never edit an applied file.** New tables go in their own file, so the applied setup stays as it was. _(What to Cook)_
20. **Check dark mode before shipping.** White surfaces need their own dark text colour, or dark mode leaves text invisible. Measure contrast in both modes. _(What to Cook)_
21. **Test pages that load data through a local server.** Opening the file directly blocks the data load. Test saved data over http too: headless Chromium on `file://` sometimes returned empty storage after a reload (3 of 16 tries, 0 of 16 over http; cause unknown). _(What to Cook, Athena's world V3)_
19. **Feedback is marked done, not deleted.** Keep the rows, set status done, and ignore done items in later reviews. Delete only on written confirmation, since it can't be undone. _(What to Cook)_
14. **Create the shared namespace in every file that uses it** (`NS = NS || {}`). A file that copies a namespace at load time sees `undefined` if it loads first. Browser smoke tests catch it; Node tests do not. _(Shimmy Specs)_
15. **Store the data version with saved state.** A restored game can hold items no longer in the data; drop the save on a version mismatch. _(Chinese Character Sudoku)_

## 5. Errors, offline and data

1. **Surface errors on screen, opt-in.** A visible error panel at the bottom, behind a settings toggle, with a header status pill. Don't rely on the console. _(Allowances, Moment, Family Habits, Speech Therapy)_
2. **Diagnostics for empty results.** An empty result with no error usually means a permissions filter. Show a diagnostic check that pings each table. _(Allowances, Family Habits)_
3. **Go offline-first when data is remote:** live (with a timeout) → local cache (with TTL) → bundled JSON. _(Moment)_
4. **Guard against duplicates from the browser.** If the browser creates records, add a database unique rule and ignore the duplicate-error code in the app. _(Allowances)_
5. **A form option implies a database rule.** "Adjustment (+/−)" means negative amounts are valid. Read what the UI promises before writing constraints. _(Allowances)_
6. **Client-side scheduled work depends on someone opening the app.** A database function or scheduled job is the robust follow-up. _(Allowances)_
7. **Test a changed front end with a stand-in client that enforces the real schema**, in a headless browser. Say that a real login was not tested. _(Allowances)_
8. **Offline is not an error.** A page that can't reach the database should say "this device only", not add an error on every load. _(Felix Maze)_
9. **Keep AI keys out of the browser.** Run storyteller or model calls as a background job between sessions, not in the page. The output was also steadier. _(Adventure)_

## 6. Supabase (any static app with a database)

Full detail, with the registry rules, is in `04 AI/Supabase/lessons.md`. Use `/supabase-project` when starting one.

1. **Read the live schema, not the repo's schema file.** Repo files drift. Query the tables and policies, then diff. Schematic status lines drift too: on 2026-11-22 four said "not applied" for tables that were live. _(Allowances, Speech Therapy, Nursery review)_
2. **Empty results with no error usually mean row-level security.** Make sure the user's row in the access table exists. _(Allowances)_
3. **Create tables with RLS enabled in the same step.** If a later step fails, the table stays locked. _(Supabase Registry)_
4. **Revoke default grants from `anon` explicitly.** New tables are granted to anon and authenticated by default; RLS is the only guard until you revoke. _(Supabase Registry)_
5. **Re-list migrations and tables right before applying.** Another session may have changed the project since you last looked. Never touch objects you didn't create. _(Supabase Registry)_
6. **Prove a data copy with a checksum** over the same fields in both places, plus row counts, instead of eyeballing. Keep the old id in a column until sign-off. _(Supabase Registry)_
7. **Test security and logic inside a rolled-back transaction**, faking the role and the user id, and return the results in an error message so nothing persists. _(Supabase Registry)_
8. **Generate insert values from the source** with a quoting function, rather than retyping them. _(Supabase Registry)_
9. **A migration call can time out without applying anything.** Check what was created before retrying, and keep the full SQL in the repo. _(Supabase Registry, Speech Therapy)_
10. **Shared logins are a hidden dependency.** Check which account an app actually signs in with before switching it over. _(Supabase Registry)_
11. **Use a shared project with prefixed tables** when several apps share a database. Register which app owns which table. _(Supabase Registry)_
12. **Only the publishable key goes in browser code.** Never put a service-role key in a static app. _(Moment, Allowances)_
13. **Log every change with one generic trigger, and roll back with one function.** A trigger copies `to_jsonb(old)` and `to_jsonb(new)` into a history table; a restore uses `jsonb_populate_record` with `on conflict (id) do update`. No per-table code. _(Adventure)_
14. **Custom sign-in: let the database refuse everything except named functions.** RLS on with no policies, plus security-definer functions with a fixed `search_path`. Test the refusals (wrong password, injection-shaped name, another user's data, expired session) in a rolled-back block. _(Shimmy Specs)_
15. **Run the security advisors after each change, and read each flagged function.** Look for security-definer functions that anonymous or any signed-in user can call. A check for `auth.uid() is not null` is not a role check: it lets every signed-in user approve something that should need an owner. Also check leaked-password protection and whether sign-ups are open. _(Nursery review, 2026-11-22)

## 7. Hosting

1. **Use GitHub Pages for anything that needs the microphone, a database, or downloads.** Artifact previews can't do these. _(Speech Therapy)_
2. **Artifact limits:** no microphone, no outside fetches beyond the page's own files, inert download links, and full HTML documents get nested in the wrapper. Supporting files can be published alongside. _(Speech Therapy)_
3. **Publish from a single place.** Keep the public site root separate from working folders so they don't collide. _(Index)_
4. **Keep a bundled data copy for double-click use.** `fetch` fails from `file://`. A generated script with the same data lets the app run from a double-click, and a validator fails when it goes stale. _(Shimmy Specs, Make 3D)_
5. **Confirm a merged change on the live URL.** The local file is not the live page; open the Pages address after the merge. _(Index, 2026-11-22)

## 8. Environment and tools

1. **Windows and PowerShell can corrupt text.** Here-strings break JS template literals, pipes mangle non-ASCII characters, and `Get-Content` can mojibake UTF-8. Write edit scripts to a file and run them with Node. _(Coins, Allowances)_
2. **Validate edits.** Run `node --check` on JS after changes. _(Coins)_
3. **Cache-bust when testing in a browser.** Add a query string with a time stamp. _(Coins)_
4. **Playwright checks:** zero JS errors after each change, and assert the numbers (for example, dot count equals solution count). _(Coins)_
5. **Hand-written PDF and DXF are viable offline.** Helvetica with computed byte offsets, and R12 DXF with layer colors standing in for lineweights. Validate outputs with an external reader. _(Quick Detail)_
6. **Keep helper functions reachable.** When splitting code, re-run every panel renderer to catch missing helpers. _(Coins)_
7. **Deliver a verifiable result.** If a build or device test can't run here, make the change, say what was verified by reading, and say what remains.
8. **Check the date from the session, not from habit.** A change-log entry was labelled with tomorrow's date. _(Chinese Character Sudoku)_
9. **Try the package registry before calling a package unreachable.** One allowlist blocked the CDN but allowed the npm registry. Academic hosts can be blocked too; ask for the file. _(Chinese Character Sudoku, Felix Maze)_
10. **Subset an offline font to the characters used, and keep its licence.** 359 glyphs came to 78 KB as woff2. SIL OFL means keeping the licence and not claiming a reserved name. _(Chinese Character Sudoku)_
11. **Test touch with real touch events** (CDP `Input.dispatchTouchEvent`), not only the mouse, and check that the page doesn't scroll while drawing. _(Chinese Character Sudoku)_
12. **Headless WebGL needs flags.** Use `--no-sandbox --use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` with the pre-installed Chromium. _(Make 3D)_
13. **AI model weights can come from npm too.** HuggingFace and GitHub release downloads were blocked, but the Kokoro voice model and its voices were on npm (`kokoro-q8-shards`, `kokoro-js`), run with `kokoro-onnx` from PyPI. Free narration with no key. _(Voice)_

## 9. Open questions to revisit

- Should convo files ever be private? Right now they are public in this repo.
- When a project leaves the nursery, what goes with it: the lessons, the convo files, or only the code?
- Which projects hold family data and belong in a private repo rather than this public one? (Adventure, Shimmy Specs)

## 10. Settings button (⚙️)

Full build rules: `02 Refs/Skills/settings_gear.md` (run as `/settings-gear`).

1. **One gear everywhere.** Lower right, the same drawer in every app: options, page links, database check, Show errors last. _(Adventure, Felix Maze, Make 3D, Chinese Character Sudoku)_
2. **Hidden is not removed.** Anything taken off the screen to save room stays reachable in ⚙️. _(Chinese Character Sudoku, `ipad_website.md`)_
3. **Errors are opt-in, at the bottom, behind ⚙️.** Log them always, so turning the toggle on shows earlier ones. _(Felix Maze, Adventure)_
4. **Build every option from one settings object.** Render each segmented control from it, and save it in a try/catch. _(Chinese Character Sudoku)_
5. **Keep the gear clear of content.** Reserve footer padding, keep the error panel off the gear's corner, and hide the gear in print. _(Make 3D, Felix Maze)_
6. **Switch modes by hash link** (`#v1`, `#v2`), so a mode can be bookmarked. _(Chinese Character Sudoku)_
7. **Page links in ⚙️ look like the option buttons.** Put them under their own heading, styled like the buttons, so they read as part of the panel. Test that the link opens with the drawer open. _(Index, 2026-11-22)

## Generated puzzles (Felix Maze)

1. **Validate generated output against what is drawn**, and reject or regrow failures automatically (best of several). Measure the failure rate over hundreds of seeds before trusting it. _(Felix Maze)_
2. **Store seeds/recipes, fingerprint published ones**, so later code changes can't silently alter something already printed. _(Felix Maze)_
3. **Check what is drawn, not only the model.** Record each drawn line while rendering and test the answer against those, not against the cell graph. For a puzzle set in words, solve it with separate code that reads the sentences the player sees. _(Felix Maze, Athena's world V3)_
4. **Compare pixels with and without the answer**, to catch layering bugs that geometry checks miss. Layer by what the solver sees: under a bridge, redraw the bridge over the answer. _(Felix Maze)_
5. **Don't warp a child's drawing to fit the generator.** Turn an effect off where the child's own line sits on top. _(Felix Maze)_
6. **Calibrate levels from samples, anchored to a named reference.** Boundaries sit halfway between the typical effort of each level. One child's "that's a level 2" moved every boundary, so keep the scale anchored to a named maze. _(Felix Maze)_
7. **Scores that all read the same are useless.** Add measures that vary, and check the spread over real samples. _(Felix Maze)_
8. **Policy belongs in the data.** A `living: true` flag on a design stops the generator, so the rule can't be forgotten. _(Felix Maze)_
9. **Keep device-made and published counters apart** (for example 001–7FF and 800–FFF), so a later batch can't collide with something saved on a device. _(Felix Maze)_
10. **Enumerate small search spaces once, then sample.** Random search kept finding the same dozen boards; enumerating all grids once gave fixed variety. _(Chinese Character Sudoku)_
11. **Time the generator after any bias change.** A capped restart budget brought one size from about 800 ms back to about 100 ms. _(Chinese Character Sudoku)_

## File-based pages and generated samples (Make 3D)
- ES module imports don't load from `file://`. Use classic scripts and UMD builds so a double-click works. _(Make 3D)_
- Generate sample files from one operation list and test that replaying the history equals the saved model. _(Make 3D)_
- Mirror a layout once at the end when the first render comes out reversed (Z-up handedness: from the front, +x points left). _(Make 3D living room)_
- Add a group before its children, or a rules engine rejects them. Rotation about one axis means a piece can only face along that axis. _(Make 3D living room)_
- Animation: keep motion in its own file, make every motion a whole number of repeats per loop, and make the first frame the rest pose. Test the loop has no jump. _(Make 3D robot)_
- A swinging leg tips the foot into the ground: counter-turn the foot at the ankle and dip the body by the hip-to-ankle drop. _(Make 3D robot)_
- "Not on the website" usually means "not merged": GitHub Pages serves `main`. _(Make 3D)_

## Logs and databases (2026-11-02)
- Keep the log of record in a table, not in files in a repo. Notes and labels change without a merge or a rebuild. Keep the files as build output. _(Make 3D scene log)_
- Check the live project's registry convention first. The same workspace can use `table_index` in one project and `app_table_registry` in another. _(Architecture project)_
- Mirror an existing owner-only policy exactly for a new table, and test it in a rolled-back `do` block that raises the counts. _(Make 3D scene log)_
- Large JSON loads go through a script run with the owner's own session token, not through a chat tool. The publishable key and the owner token stay out of the repo. _(Make 3D scene log)_
- Flag a sign-in email that appears in a public repo's migration rather than repeating it. _(Make 3D scene log)_


## Photo to 3-D workflow (2026-11-02, from the living room)
1. **Read every photo before modelling**, and write a short scene list (walls, openings, big objects, small objects). Ask about any photo that contradicts another. _(Make 3D living room)_
2. **Plan and elevations first, in 2-D.** Draw the room from the photos, then one elevation per wall, before any 3-D. Generate them from the model data so the drawings and the 3-D scene cannot drift. _(Make 3D tools/drawings.js)_
3. **Largest objects first in 3-D:** room shell, openings, bookcase, sofa, table, then the small items. Check alignment against the plan after each tier. _(Make 3D)_
4. **Name the next tier of questions** after each pass (what is on the top of the bookcase, what sits on the table) and put them to the owner, not guessed. _(Make 3D)_
5. **Refine in increments, each reviewed against the photos and the plan.** Keep every version reproducible, and label it. Expect the first pass to need a re-layout when a new photo shows the room differently. _(Make 3D V01 to V15, V2.1 to V2.5)_
6. **Mirror-check the first render** (with Z up, from the front, +x is on the left). _(Make 3D)_
7. **Rotation about one axis only** means pieces can only face along that axis. Lay the room out to suit. _(Make 3D)_
8. **Log every version in a table, not files,** so notes and labels change without a merge. _(Make 3D scene log)_
9. **Keep the photos private.** They go in `private/` and are never committed. _(Make 3D)_

## Pull requests and merges (2026-11-02, from Make 3D)

- **Check mergeability before every merge.** A PR can show `dirty` (conflict) or `unknown` (not yet recomputed) after a push. Read it again before merging. Fetch the base and merge it into the branch. Do not rebase a shared branch.
- **Keep both sides of a documentation conflict.** When both branches add a new section to the same notes file, keep both sections, one after the other.
- **Merge with the head SHA you checked** (`expectedHeadSha`). A draft must be marked ready for review before it can merge.

## Skeleton meshes (Make 3D hawk, 2026-11-02)

- For anything that bends, build a closed mesh on a skeleton line (smooth tube, capped, watertight) instead of stacking extruded boxes; keep a separate open, double-sided type for truly thin things (leaves, grass, flags). Prove closure by counting: every edge in exactly two triangles, positive signed volume.
- Let separate parts ride a joint (`attach`) instead of copying motions; use eased, closed keyframes for one-off beats in a loop; derive banking and pitch from the path.
- Test a rig by sampling every vertex over the whole loop (ground clearance, reach, fold), not by looking at one frame.

## From Grand Ocean Aquarium (Make 3D, 2026-11-02)

- **See-through surfaces must not block taps.** In a 3-D viewer, make glass and water ignore picks (opacity under 0.4) so the object behind can be selected.
- **Plan the object budget before the detail.** Count parts per item (a fish is 4 to 10), then choose detail per increment so the counts land near the targets (100, 150, 200, 500, 1,000).
- **Group many movers.** Move a school or a crowd as one group with one motion and keep each member as a named child, so a thousand parts need only a few hundred motions.
- **Seed random layout by key.** Seeding each random choice by the object's key keeps earlier increments identical when later ones add objects.

## Small models and several views (Jimmy liked this, Make 3D, 2026-11-02)

- **Make a small test model of one part first** (one of each animal, one room), look at it close up, fix it, then build the full scene from it.
- **Look at every scene from several named views** (front, behind, side, inside) and at two times if it moves. Each view catches something the others hide.

## Making motion look real (Make 3D hawk V07, 2026-11-02)

- If a reviewer calls an animation diagrammatic, replace chosen speeds with energy: gravity, drag and a thrust that is solved so the loop closes. Draw the invisible cause (rising air, wind) so the motion has a reason.
- Scale gravity with the world. Cap roll and flapping near the ground, and test every vertex over the whole loop against the ground.

## From the Coastal Habitat Aquarium (Make 3D, 2026-11-02)

- **Fix the container before the contents** when a scene reads as a stage set. Define the shape once as a function and derive walls, rock, windows and bounds from it.
- **Rejection-sample motion paths against the shape** (distance to walls, obstacles), seeded by key, then prove them in a test at many times.
- **Rest spheres on the floor** instead of burying them, or parts hang below the ground.

## From the habitat's V05 to V07 (Make 3D, 2026-11-02)

- **Extruding a plan is still a box.** Add vertical variation: a lean that varies by angle, several floor levels, space underneath, bridges over and tunnels through.
- **Hash the old increments before changing a generator** and compare after, to prove the old versions did not change.
- **Test a group's spread, not only its centre path.** A school passed the centre check but its members crossed an obstacle.
- **Keep a cutaway scene for review** when opaque parts hide the structure.

## Physics-based decay models (Paper Again, 2026-11-03)

- Ask for the target look in a short round of questions before building. Growth was built from hand-placed shapes and looked like a mesh with pieces falling out; the fix was the target, not more detail.
- A particle-spring model needs plastic bend springs (creases stay), self-contact with friction (layers hold), and a stand-in shell for shapes that must stay together. Self-contact alone let a ball spread flat within a second of release.
- Define cuts on the material's own (flat) coordinates, and break every spring that crosses the line, including two-cell bend springs. A world-space cut missed the layers and bend springs reconnected the pieces.
- Count pieces by faces, not loose particles, or every cut looks like many pieces.
- Re-centre the object after each step, or it drifts off screen.
- Bake the frames once. A replay that takes 40 s cannot load on a page. A `<script>`-tag cache works from `file://`; check it against a fingerprint of the story.
- Smoke-test (settle, NaN check, timing, one frame) before writing the story, and record each tuned constant with its reason.
- Say what a result is not. Show limits next to every result.

## Planning pages and world formats (Growth, 2026-11-03)

- When Jimmy says a page "looks just like" another, ask what he wants to do on it. A viewer and an authoring page are different tools.
- One generic world format (seed, environment, time rules, steps, outputs) plus a time model per world. A computed model and a recorded one both fit.
- Put `{tokens}` in story text so it stays true when a number changes. Leave unknown tokens visible.
- Run a simulation's model on its own and tune it before writing the story. Add the damping a real system has (reserves, refuges, other food) before a boom-and-bust model collapses to zero.
- An AI loop without a server: build the prompt, copy it, paste the JSON reply back, validate before applying.
- A link can carry a draft in `#draft=…`. Treat it as untrusted: text only, no images, checked colours.
- Show the readable result first and fold the editing UI away. Measure the page height.
- Test the page at phone width and measure which element overflows.
- When a shared page changes, load every existing item once.

## Privacy, owner access and checks (2026-11-04)

- **Never put a sign-in email in a public migration.** A repo file is public forever, and rewriting history is disruptive and rarely removes every copy. Identify the owner by auth user id in an owner table that is filled by hand, and check policies with `public.platform_is_owner()`. _(Growth, Make 3D; `04 AI/Supabase/platform_owner.sql`)_
- **Check the live policies before deciding a repo fix is enough.** The repo copy and the live database can differ. The Architecture project had email-based policies live on eleven tables that the repo files didn't cover. _(Architecture, 2026-11-04)_
- **Read every result set of a multi-statement query.** Some clients show only the last result, so an empty-looking check can hide a live policy. _(Architecture, 2026-11-04)_
- **Test an owner rule in a rolled-back block** that returns the owner and non-owner results in the raise message. Create the table, function and policy inside the block, so the rollback removes all of them. _(Architecture, 2026-11-04)_
- **A pattern that starts with a dash needs `grep -e`.** Otherwise grep reads it as an option and reports nothing, so a scanner can pass with a real problem in place. Test every scanner on a fixture with planted problems. _(Privacy scan, 2026-11-04)_
- **Sandbox proxy errors are not app errors.** A `net::ERR_TUNNEL_CONNECTION_FAILED` to an outside host means the sandbox blocked it. Name the host and check the page still works without it. _(Expansion Wars smoke run, 2026-11-04)_
- **Feedback notes belong on the item, not in the page's head.** Save each note with the map, level or screen it is about, the page and the time, so the owner can act on it later without asking what it meant. _(Expansion Wars, Fishes, Felix Maze)_
- **A starter that hides its own box fails the first test.** Put the box inside the panel that opens it, and let the panel do the hiding. _(feedback_notes starter, 2026-11-04)_

## Pasting SQL and choosing a track (2026-11-04)

- **The manual paste is the default route.** The migration tool times out or waits for a confirmation, so write short numbered files (`000_` owner check, `test_` rolled back, `001_` the change, `verify_` read-only) and let the owner paste them into the SQL editor in order. Ask for the verification output back before calling it done. _(Adventure, Supabase lessons 8; `02 Refs/Skills/supabase_link.md`)_
- **Check paste files before the owner runs them.** The checker catches psql meta-commands, server file reads, unbalanced `$$` quotes, emails, secret keys, and a second run that would fail on a policy. Test the checker on planted bad files. _(`scripts/sql_paste_check.py`)_
- **Set the track first.** Family play and studio design need different density, words, palettes and database owners. Deciding it at the start avoids rebuilding the screen later. _(`02 Refs/Workflow/project_track.md` and `family_project_track.md` / `architecture_project_track.md`)_
- **Collapsible panels keep the screen clear.** Keep each header visible when collapsed, and remember the state per device. Test the toggle and the reload. _(project_track snippet, headless run 2026-11-04)_

## 3-D toy worlds (Athena's world V2)
- A cut-away diorama: orthographic camera at an isometric angle, drop the walls facing the camera, sink scenery on the camera side. Drag turns, pinch zooms, a tap under 8 px is a tap. _(Athena's world)_
- Cartoon look in Three.js without post-processing: MeshToonMaterial with a three-step gradient plus a back-face outline shell scaled about the shape's middle. _(Athena's world)_
- Vendor `three.min.js` (r128 UMD) into the project when the CDN may be blocked or offline play matters. _(Athena's world)_

## Audio and story worlds (Adventure, 2026-11-10)
- Test audio seeking with a server that answers Range requests (`npx http-server`), not `python3 -m http.server`: without Range, Chromium can't seek an MP3 and every jump lands at 0. Seek only after `loadedmetadata`. _(Adventure)_
- To stop an `<audio>`, clear `onerror`/`onended` first, then `removeAttribute('src')` and `load()`. Clearing `src` fires an error that can stop the next reading. _(Adventure)_
- Reuse Voice's script-story format (cast + lines with `who`, `sfx`, `notes`) for any narrated content; a Kokoro recording with per-line timings plus a per-character iPad-voice fallback covers online and offline. _(Adventure, from Voice)_
- Local Postgres 16 is installed in cloud sessions: test a Supabase SQL chain there with stub `anon`/`authenticated` roles and an `auth.uid()` function, in a throwaway folder the postgres user can reach. _(Adventure)_

## Graduating projects (2026-11-10)
- When a project leaves the nursery, the copies left behind cause confusion: remove the nursery folder and its `04 AI` notes once the new site is live, and point every live reference (schematics, tracker, Supabase brief, other projects' "copied from" notes) at the new repo. History stays in git. _(Index clean-up)_
- The database registry drifts silently: six apps still said `ShimmyCane/Index` after graduating. Make "point the registry at the new repo" a step of graduating (`/graduate-project` step 6), and check `select app, repo from app_table_registry where repo = 'ShimmyCane/Index'` now and then: only nursery apps should appear. _(Index clean-up)_
- Nursery and graduated pages share one origin (`shimmycane.github.io`), so `localStorage` carries over between them. Keep storage keys prefixed per app. _(graduate_project)_
- When a request is ambiguous ("make sure the names are linked"), check the likely targets first (repos, home page, registry), then ask one multiple-choice question naming them. _(Adventure)_

## Microphone permission in web apps (from Rhythm Sticks)
- A page cannot make a browser remember "allow". Reduce asks instead: one `getUserMedia` per visit (keep the stream switched off with `track.enabled = false` between uses where the Permissions API is missing), release it when the permission reads `granted`, never retry after a refusal, and offer a button to try again. If the first request comes before any touch and is refused, retry once on the first touch (iOS wants a gesture).

- **For music, turn off echo cancellation, noise suppression and auto gain** in `getUserMedia`. They distort piano notes. The count-in also leaks into a recording through the speaker, so keep the last beat short. _(Athena's Piano Companion, 2026-11-22)

## Low-lag sound in web apps (from Rhythm Sticks 0.2.0)
- Build the audio engine at page start (it stays suspended), resume it inside the first touch, play one silent sound then, and also try touchend and mousedown for Safari. Act on pointer-down. Compute nothing per sound that can be computed once (cache plucked-string buffers).
- **iPhone: declare playback, and wake on finger-up.** Set `navigator.audioSession.type = 'playback'`, or the silent switch mutes Web Audio (a PC has no such switch, so desktop tests pass). A finger going down does not count as permission to start sound: call `resume()` on `touchend`, `pointerup`, `click` and keys, every time, not once. _(Rhythm Sticks 0.3.0; missed again in Felix skittles 0.1.0)_
- Microphone onsets: detect on the audio thread with an AudioWorklet (blocks of ~3 ms) rather than per animation frame, require a jump over the last ~12 ms so breath and speech do not trigger, and ignore a short window after the app's own noisy sounds.
- Whatever remains is the device: microphone plus speaker is tens of milliseconds, and Bluetooth adds 100 to 200. Give the user a measuring button instead of guessing.

## Games with a simulation core (Felix Gear Wars, 2026-11-16)

1. **Keep the rules free of the DOM** so a Node bot can play every level and a matrix can test every counter. Balance problems show up in minutes. _(Felix Gear Wars)_
2. **Space the test units out.** Splash damage on a clump makes every unit look broken. _(Felix Gear Wars)_
3. **Make the ending impossible where it must be.** A mode that must not end (free-for-all) needs an unbreakable target and no "all waves cleared" win. _(Felix Gear Wars)_
4. **Draw bigger than the logic.** A battlefield with small figures and lots of sky reads as empty; scale the art, not the rules. _(Felix Gear Wars)_
5. **Log every swallowed error** to the opt-in panel, including sound, and then call every effect in a test. _(Felix Gear Wars)_

## Content apps and outside links (Better Parenting, 2026-11-16)
- **Only link a video that a search returned.** The sandbox cannot open YouTube, so an id from memory cannot be checked. Label search-found links as unwatched and add a search link as the fallback.
- **Family details are a device setting, never content.** A child's grade drives a filter from ⚙️; the public repo holds nothing about the family.


## Model iteration (promoted 2026-11-18, from the Make-3D x Construct camp-move diorama)

- Check the scale against real sizes before building anything (1 in = 2 ft: halve the real size). A wrong scale makes every object read wrong.
- A single block is not the object. Build each object from its real parts, with its real attitude (lean, tilt, pose).
- Keep filler out. Density is more detail in the objects that exist; add objects only when asked.
- After every change: tests, then build, then the picture (whole scene plus close-ups from a readable angle), then overlaps.
- A field the build does not copy is lost without an error. Compare one source object with its model object.
- Browser tests find what unit tests miss: a viewer that renders once, a number input that blocks a value, a drawer whose items overlap.
Full notes: `04 AI/Graduated/Make-3D x Construct/model_iteration_lessons.md`.

## From Athena's Piano Companion (2026-11-20)
- Hands-free audio tools: every voice command has a touch twin; speech recognition may be missing or slow.
- Count samples, not wall time, so a test can feed made-up sound instantly and live code is the same code.
- For music input, switch off echo cancelling, noise suppression and auto gain.
- A learned gesture (a few notes) needs a context guard (a pause first), or it fires in the middle of a tune.
- Give every synced table the same bookkeeping columns (`id`, `updated_at`) so one sync routine serves all.

## Repos, versions and attribution (2026-11-21, from Paper Airplanes x A-10 Warthog)
- Co-author lines never block a commit. Jimmy wants Claude credited as co-author; a session rule that bars naming a model is his call to lift, not a reason to hold a commit. Use the session's attribution line on every commit.
- When a build is archived as vN, bump the live build to the next major in both `package.json` and `package-lock.json` in the same commit, so the archive and the live build are never confused.

## Graduated projects linger in the nursery (2026-11-24)
- A project can be copied out and linked from the home page by hand while its nursery folder stays behind. Nine did. Before removing, trust the home page: a project whose tile is an external `shimmycane.github.io` link and has no `03%20Projects/` link is out. Confirm each site returns 200, then `git rm`.
- Check the home page against `03 Projects/` after each graduation, not only when starting a new one.
- Before a hard reset to origin, check that nothing is ahead of it (`git rev-list --left-right --count main...origin/main`); the only things lost are uncommitted changes.

## 11. Rendering and games (from Paper Airplanes x A-10 Warthog, 2026-11-25)

1. **Set the drawing transform inside each overlay.** A full-screen veil drawn after a step that left the transform at 1× covered only a quarter of the picture, and the seam showed at the centre. Each overlay sets its own transform. _(Paper Airplanes x A-10 Warthog)_
2. **Find a visual bug by removing one thing at a time.** Three one-shot renders (clear weather, shadow off, overlay off) located a seam in minutes. Keep the test shot small and repeatable. _(Paper Airplanes x A-10 Warthog)_
3. **A coarse grid of a field shows its cell and window edges.** Fade the field to nothing over its last few hundred metres, so the edge never shows as a line. _(Paper Airplanes x A-10 Warthog)_
4. **Tint by caching a copy, not by painting over the picture.** Multiply each sprite's layers by the light and keep one copy per light level (quantised, a small cache). Keep the sprite's own outline with a `destination-in` pass. _(Paper Airplanes x A-10 Warthog)_
5. **Let the game clock be the real clock.** Each mission starts at its own time of day and runs in real time; no speed setting is needed. A setting for "still or fast" was removed after the user said nothing should be static. _(Paper Airplanes x A-10 Warthog)_
6. **Check astronomy against known values before trusting it.** Solar noon, sunset and the bearing at a known place and day show a sign or time error at once. _(Paper Airplanes x A-10 Warthog)_
7. **Put open questions next to the feedback box.** A short "Questions" group in the settings panel ties each answer to the screen it is about. _(Paper Airplanes x A-10 Warthog)_

- (2026-11-25, Cheetah Simulator) A soft setting (Gentle mode) changes how a true thing is told, never the true thing itself. Keep a panel that always shows the real facts.

## Skill and repo housekeeping (2026-11-25)

- After moving or retiring a skill, check every `.claude/skills/*/SKILL.md` path exists. Several wrappers pointed to files that had moved or gone.
- Read `git show --stat` after a move commit. One commit meant to restore a skill deleted it, and the next deleted another.
- When two rules disagree, name the later decision and mark the earlier one superseded (marking notes done: preferences section 10).
- A test or build script may rewrite tracked files (Salmon Leap's version test does). Check `git status` after running tests.
- On Windows with `core.autocrlf`, a "stale bundle" check can fail on line endings alone. Compare with `--ignore-space-at-eol` before rebuilding.

## From Listen to Dad (2026-12-08)

- **A short objection can hide a bigger point.** "Three dots, so tiles once" meant the layers should not look like repeated tiles. Ask for the screen it describes before rebuilding. _(Listen to Dad)_
- **Read "forever" against the confirmed decision.** When a new request sounds like it cancels a confirmed decision, state both readings in one line and ask first. Reversing it without asking cost two rounds. _(Listen to Dad)_
- **Mock the family database at the network layer for the first test.** Intercept the project URL, answer sign-in, the member link, reads and uploads, and check only the signed-in member's own rows are written. Say the real sign-in was not tried. _(Listen to Dad)_
- **Chromium's fake microphone** (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`) lets a recording path be tested headless. Real device still untested. _(Listen to Dad)_
- **Changing a person's identity changes their keys.** When local profiles become family members, recordings under the old names stop playing. Warn the user before the first sign-in. _(Listen to Dad)_
- **Stacking on an open draft PR** puts unrelated work in it. Branch from `main` for each separate change. _(Listen to Dad)_

## From English Class (2026-12-11)

- **A sync that does nothing must say why.** A missing link made saves silently stay on the device; the page now reports the reason after sign-in. _(English Class)_
- **Check the branch before every commit.** A commit landed on local `main` after a merge. Run the branch check first; recover by moving the commit to a branch from the latest `main`. _(English Class)_
- **Quotes in teaching material are checked by the build.** A key must quote text that is in its passage; the build refuses otherwise. It caught a mis-copied quote. _(English Class)_
- **Gate content by age band.** A substitute text is worse than a "being prepared" note. _(English Class)_
- **One job per screen for a new person.** Hide the secondary list until set-up is done. _(English Class)_
- **One source for profiles.** A device copy of a profile drifts; read the view and cache per device only. _(English Class)_
- **Read the identity before linking it.** Link by user id after checking which person the id belongs to. Never use an email in a migration. _(English Class)_
- **Mock by host, not by glob.** A glob like `**/x.co/**` can match nothing and let the real network answer. _(English Class)_
- **Check the file a style lives in, and check the page for missing ids** after any header or markup change. _(English Class)_
- **Public-domain sources: title check and a licence line per source**, with raw text kept out of git. _(English Class)_
- **A blocked host needs a separate environment, and read the leave statement first.** Switching drops the old environment's secrets. _(English Class)_
- **A PR whose base moved returns 405 on merge.** Re-fetch, confirm it is clean, and retry. A draft must be marked ready before merge. _(English Class)_

## From English Class quick practice (2026-12-11)
- Recall practice: a card goes back after 2, 7 and 30 days, and a missed card starts again. The gaps lengthen only on success.
- Capture is separate from sorting. A timed burst of fragments first, then naming, keeps the flow from stopping.
- A title that joins two ideas gets a warning, not a block: a prompt to split it, and the learner decides.
- Keep research notes public-safe in a `research/` folder, with a line on how sure each finding is.

## From Athena's Sing Along (2026-12-14)
- **Version the whole page, not just the app.** A version number in the code is not enough: if the script links keep an old `?v=`, a phone can run old code while the page says the new version. Make every link carry the same number, and check with one grep. _(Athena's Sing Along)_
- **Give each build a visible sign.** A tint change or a version line on screen lets the person see at a glance that the new build loaded. Keep it slight, and keep the layout unchanged. _(Athena's Sing Along)_
- **A picture of the analysis must show when it doesn't match.** A take with no voice near the line (a hum, room noise) was scored as "an octave lower" and praised. Octave folding hides bad matches, so reject a take that sits far from the line before scoring, and say so. _(Athena's Sing Along)_
- **Check the order of a countdown in a headless run.** A silent count-in that ends before the guide does not read as a countdown to recording. Put the visible count right before the recording starts and test the sequence of states. _(Athena's Sing Along)_
- **Answer what was asked, and say what is partly built.** A first version (for example, nudges in fixed steps) is not the mode the person described. Name what is missing and do not mark a request done until it is. _(Athena's Sing Along)_


## From Athena's play along (2026-12-15 to 12-17)
- **Store recordings in real units, not in a tempo-relative unit.** Beats make a recording change speed when the tempo setting changes. Seconds keep it as it was played.
- **Draw from the real numbers, then look at a screenshot.** A swapped edge made every note a short pill while the data was correct.
- **Test sound input with a known file.** Give the headless browser a file as its microphone. The default beep passes for a detector that is working, or fails one that is.
- **A virtual device goes through the same input as the real one.** Then the rest of the app is tested in the same way without hardware.
- **Forget held inputs when a device goes away.** A release message never arrives from a disconnected device.
- **Check a browser feature before designing around it.** Confirm the target browser supports it first.
- **Fetch before branching.** A local main behind the remote drops merged work when a new branch starts from it.
- **Put each shell edit in a quoted heredoc file.** Double-quoted shell strings expand `$()` and backticks.

## From My Curiosities, the tutor (2026-12-22)
- **Record what the player said, not only what the parent noticed.** Two taps after a game (again or enough, what next) would fill the largest gap in every project.
- **Mark notes about people as said, seen or guessed,** with a source and a date. A project named after someone is not proof of an interest.
- **A shared family login is one person to the database.** Keep notes a child should not read in tables with no browser access.
- **Results need an idea's id, not a chapter name.** Otherwise nothing can say what to bring back.
- **A public ticket can point at private data without naming it.** Tell the owner directly instead.
- **Fix links when a project graduates.** Relative paths to old neighbours break silently.
- **One queue, one sender.** A page that saves to a database can double-send and drop an answer on two quick taps. Test fast taps against a slow pretend server.
- **To tell many repos something, keep one table keyed by repo name.** A skill reads that repo's rows and writes back a status. The repo filter is an instruction, not a lock, so say so.
- **A note that a public repo's session will read holds nothing about a person.** The session may copy it into a commit.
- **Give a shared-login page an honest line:** who can read the answers.

## From Drawing on Vellum 1.1.0 (2026-12-23)

- **Time a canvas frame, not the script.** The script can take under 1 ms while the frame takes 40. Read one pixel back to force the work, at `deviceScaleFactor` 2, and compare with the version before. Keep a background that does not change as a picture.
- **An old test that starts failing may have found something real.** A time limit in a test failed because drawing had become slow; measure before raising the limit.
- **When a coordinate origin moves, move everything measured from it in one function.** Lines moved and photos stayed behind.

## Worksheets and lessons for children (English Class, 2026-12-28)
- Ask age and stamina first; start smaller than you think. Paper carries the lowest level; deeper questions are talk for the grown-up.
- Keep one content file per unit and generate the page and the printables from it. Fail the print step if a side overflows.
- Bundle the early-reader font with printables, so the PDF has the right letter shapes.

## Cuts, status colours and scripts (Drawing on Vellum 1.6.0, 2026-12-24)
- A colour that marks a state (new, proposed) should be a switch, off by default once it can cover the whole screen.
- Test a view on the person's own data before calling it done; keep that data out of the repo.
- When a step is done at every merge or for every check, write it as a script in the project's `tools/`.

## From Family Priorities graduation (2026-12-25)
- **A repo's Pages address is case-sensitive in its path.** Check the link with the repo's exact name; a lowercase copy of the same name gave 404 while the real one gave 200.
- **A new Pages site can answer 404 for a few minutes after it is switched on.** Retry on a timer before calling it broken.
- **Let the owner choose visibility on the GitHub form.** An agent that creates a public repo on its own is not what the owner asked for; the form lets them pick Public themselves.
- **Check a published copy for personal details, names of places included,** and reword in the published copy only, with a note in the checklist.

## From Drafting (2026-11-18 to 2026-12-08), extracted before the project was removed
- **A test that checks the wrong place fails for the wrong reason.** Put the probe where the code will read it, and check where it lands before you read a failure as a bug in the code.
- **Read the file back, not the source.** Check the output the way a reader will see it, and count what was written against what was read. The cheap count guards the next change to the writer.
- **Use an outside validator for files you hand-write.** It can run in the test step and stay out of the page. A passing validator still does not prove the target program opens the file; say so.
- **A rule that is never triggered is not a test.** Build one case that must trip the rule, with a known answer, and check the rule fires.
- **Say what a sample score proves.** A sample that scores well can pass while the branch behind it never ran. Name the branch the number actually tested.
- **Write the unit rule before any code.** Real units and paper units differ by the scale factor. A converter that multiplies by it by mistake is off by the scale in the final file.
- **Input from a pen is a sketch, not a trace.** Read each shape for its intent and redraw it, then check the redraw against the original. Count doubled strokes before drawing.
- **Search every sibling repo before writing "not built".** A search of one repo can miss earlier work in another; search all of them, history folders included.
- **Check each version's rules when one branch serves two versions.** A field that is legal in one version can break the other.

## From Drawing on Vellum graduation (2026-12-25)
- **Search for an old folder in every spelling before you remove it.** Plain name, URL-encoded (`%20`) and relative (`../`) forms, in docs and in command lines. A first search of the plain name missed three kinds of pointer.
- **Keep the GitHub casing in links.** A repo created in lowercase can come back under a mixed-case name; the lowercase Pages URL answered 404 while the GitHub-cased one answered 200.
- **A vendored component keeps its licence row when its project leaves.** If its only copy sat in an excluded archive, the row points to where that copy now lives, and it says whether the new repo uses it.
- **Wait for an animation to settle before a tap in a test.** A fixed 100 ms wait let a test tap a layer still moving after a drag. Wait for the settle time, then tap; a failure that passes when run alone is a timing fault to fix, not a rerun.
- **Run the full browser suite before calling a graduation checked.** The logic tests passed while one browser test failed.
- **Cloud sessions reach the GitHub REST API, not GraphQL.** `gh pr create` and GraphQL calls are refused; open a draft with `gh api repos/{owner}/{repo}/pulls -F draft=true`. The Pages settings API is also refused, so check the site with `curl` on a page and a deployed file.
- **Set the registry's repo column to the GitHub name, then check `app_table_unregistered`** for the app's table prefix.
- **A requested commit trailer can conflict with a harness rule.** When the owner's trailer names a model and the harness forbids model names in commits, use the generic trailer and say so in the report.

## From the Drawing on Vellum hand-over (2026-12-25)
- **A review hold on a git command is not cleared by repeating it.** Two identical retries were held in the same session. A fresh session with the repo attached was able to push. Check that each step works alone (a dry-run commit, then the push) before blaming the whole command.
- **Brief a child session on its branch and its limits.** The child pushed to a side branch and opened a draft pull request in Index that was not asked for. Name the branch, say which repos it may write to, and say that it may not open pull requests.
- **Do not link a page before it is live.** A draft pull request switched the home page tile to a Pages site that was not yet on. Change the link only after the live check passes, which is step 7 after step 5.
- **Keep one copy of each source.** The nursery copy, the repo and the old-version archives each drifted once. Before a graduation, decide which copy is the source and what is left out (here, the old versions, which stay in Index history).

## Supabase sign-up (2026-12-25)
- **A publishable key plus open sign-up means anyone can be "signed in".** When setting up or checking a project, read `/auth/v1/settings` for `disable_signup`, and gate family tables on a role check, not on `authenticated`.

## From planning the Critical Chinese Reader (2026-12-25)
- **A matching count does not prove a match.** Data derived from a text (timings, alignment, audio) carries a hash of that text. Comparing the number of paragraphs lets an edit inside a paragraph pass. _(Felix Gear Wars Lore)_
- **Notes on a text need stored ids and the quoted words.** Array positions shift when a paragraph is inserted. Keep the quote, so a note that no longer matches is flagged instead of moved.
- **Automatic pinyin is a draft.** Tools misread common words (长, 得) with no sign of doubt. List the characters with several readings and have a person confirm them.
- **Test access rules inside the database, by role.** In a cloud session the proxy can replace the key on a request, so a "public key only" call may succeed and prove nothing.
- **What is derived from a private text is private too:** a font subset, a word list, a screenshot, a question about one line.
- **Newest-wins sync needs a clock guard:** stamp an edit as the later of now and the version it changes plus 1 ms, or a device with a fast clock undoes it.

## Long texts in a browser (Critical Chinese Reader, 2026-12-26)
- localStorage holds only a few million characters for a whole site. Use IndexedDB for long content.
- `content-visibility: auto` speeds long pages greatly; re-aim after scrolling to a saved place.

## Changing a worksheet template (Chinese Worksheets, 2026-12-28)
- **A colour-coded sketch labels parts, not print colours.** For print, default to black, white and grey, or ask.
- **Find the project's real home before prototyping.** A graduated project is built in its own repo; a prototype here gets thrown away.
- **One drawing file per layout makes a switch cheap.** Where a second layout had its own code and pages, most of the work was unhooking it.
- **A new layout changes sheet counts and codes.** Check everything keyed by code (footer lines, indexes other apps read).

## From English Class graduation (2026-12-28)
- **Recheck a folder that kept changing after it was "ready".** New pages and new graduation rules meant step 2 had to be done again.
- **A view needs a registry row too.** The unregistered check at step 6 found one.

## From Family Priorities, second graduation (2026-12-28)
- A graduation record can be copied from an earlier entry and keep the wrong facts (Pages address, home section). Check each ticked step against main, the registry and the live URL before ticking it.
- Before removing a nursery folder, diff its app code against the repo. Only the rewritten standalone docs should differ; anything else means the copy is not safe to delete.

## Tickets and a placement check (2026-12-31)
- **"Open a ticket" means a database ticket** (`mc_repo_notes`), not a GitHub issue. _(Jimmy)_
- **Look at a screenshot even when the test is clean.** `replaceChildren(null)` printed "null" on screen with zero errors.
- **Do not let a helper button give away the answer:** a "hear it" button showed the character to be written.
- **A placement check must step down as well as up.**

## Recording people for a long time (Chinese Check, 2026-12-31)
- **Store a long recording in pieces as it is made** (IndexedDB, every few seconds), and offer it back after a crash. Clear it only when a person says the file is saved.
- **A tool that labels people from sound proposes; a person confirms.** Mark each result as measured, counted or guessed, and flag doubtful lines without moving them.
- **Put the analysis behind a plain text file** that a person can correct or type. It can be tested without the models.

## Merging apps, sync and folders (2026-12-31)
- **Test sync with two devices and try to lose data**, against a fake database. A re-scan drops only what this device added.
- **A private repo with no Pages site has no address.** Settle where a moved app will run, and check every home tile answers 200.
- **A synced cloud folder (Box Drive) is just a folder.** A folder picker reads it in the browser with no API or upload.

## Five family apps, clean-up and week change (2027-01-01)
- **Page every read of a table that grows.** A database can cap rows per request and say nothing about the rest. Read in pages, and write nothing permanent from a read that did not finish. One family app was silently scoring from the first 1,000 of about 1,200 ticks.
- **Change a week or period with a cutover date.** When the start of a week changes, keep old weeks as they were and name the date the new rule starts. Ask what this week becomes (it may be short, and targets must shrink with it). Stored period keys, past awards and parent overrides all depend on the old boundary. Regrouping history was tried first and had to be undone.
- **Set the rule before you lock records.** Settle how a period is defined before creating a table whose rows can never change. Add a constraint that refuses the old shape, because a browser can still be running the old page after the new one is published.
- **Clearing in a synced app needs a marker.** Deleting on one device is undone by the next sync from another. Record when it was cleared and drop older rows everywhere. A delete with no delete policy reports success and removes nothing, so check the policy.
- **Say who acts in each question.** In an answer form, write "Shall I merge now?" rather than "Which will you merge?", so an answer is a clear instruction. Continue the existing convo numbering; do not start a new series at v0.1.
- **After fixing a scheduled job, check if it already ran.** A job that runs on the 1st may have run hours before the fix on the 1st. Read its run history and the rows it should have written before saying it is safe.

## From Athena's world V3 (2027-01-01)
- **An old version that shares a save keeps what it does not know.** An archived version that shares a save with the new one keeps the fields and items it does not know. Patch it before freezing it. V2 dropped unknown bag things and placed things, so opening it would have removed V3 rewards. _(Athena's world V3)_
- **Give parallel agents one short contract.** For parallel agents, write one short contract file, a working stub for each part and a separate file set for each agent, then use an integrator and a separate reviewer. Four builders worked at once with no clashes. _(Athena's world V3)_
- **Send play-count totals, not steps.** Each device sends its running total per day and area as an upsert, not steps. Stop the clock after two minutes without a touch, keep counts only (never typed words), and show the off switch. A repeated send of a total never counts twice; a repeated step does. _(Athena's world V3)_
- **Look at the cloud copy before the first upload.** A save made while the first read is on its way has a newer time and can replace a fuller game. Hold uploads until the first read is done, and compare with the time from before the visit. _(Athena's world V3)_
- **Long play time can mean fun or stuck.** Read play time one person at a time, set no streaks or targets, and ask before concluding. The number alone cannot tell enjoyment from being stuck. _(Athena's world V3)_
- **Keep a child’s drawing as strokes in a save.** When a drawing lives in a save, keep it as thinned strokes, not as an image. Thinned whole-number points fit in the save and repaint at any size; an image does not belong there. _(Athena's world V3)_
- **Put a standing permission in the always-loaded preferences.** When the owner gives a standing permission, record it in the always-loaded preferences file. Otherwise each new session asks again. _(Athena's world V3)_

## From Future Architect (2027-01-02)
- **Do not deliver through artifacts.** Jimmy can no longer see artifacts on most devices. Publish pages to the repo's GitHub Pages site, or send an HTML file. This also applies to answer pages (item 19). _(Future Architect)_
- **A hard-to-read diagram wants folding, not more colour.** A mind map that opens one branch at a time read better than a grid of stages and levels. Reuse the owner's own map style. _(Future Architect)_
