# Jimmy's Personal Preferences & Design Principles

**Context**: Workspace Global AI Reference  
**Last Updated**: January 1, 2027  

---

## 1. UI & Visual Design (iPad / Tablet Focus)
* **Target Audience & Tone**: Games and tools are often intended as a "play thing for the kids on iPad".
* **Color Palette**: Light pastel color schemes (e.g. soft vanilla, sage, peach, mint, coral). Avoid harsh high-contrast black/white or neon tones unless specifically asked.
* **Graphics & Styling**: Simple, bold lines (2.5px – 3.5px solid dark borders) with tactile depth (`box-shadow: 0 4px 0 ...`). Avoid stark wireframes; make it graphically rich, cute, and engaging.
* **Focus & Simplicity**: Minimize text, nested menus, and clutter. Keep the primary activity / game board front and center.
* **Settings & Extensions Anchor**: Place a dedicated **floating gear button (`⚙️`) in the lower-right corner** that opens a clean drawer or modal for options and extensions. Full build rules: `04 AI/Skills/settings_gear.md`.
* **Errors at the bottom**: Error messages should appear at the bottom of the page (not as top banners), behind a "Show errors" toggle in the gear panel. Never force errors on screen — users should opt in.
* **Two tracks** (`02 Refs/Workflow/project_track.md`): **A. Family play** is simple, graphic and short on words, with everything secondary in ⚙️. **B. Studio design** (architecture, 3-D, specifications) is denser and more formal, with more options and words, still in orderly panels.
* **Collapsible by default**: every panel has a header with an icon and a name, and a ▸/▾ marker. Collapsing keeps the header visible, so the screen stays graphically clear. Track A starts closed on a small screen.
* **Large Buttons**: Generous touch targets suited for tablet fingers (minimum 48px to 68px heights).
* **Layout details** (two-column play/reference layout, decluttering into settings, no layout jumps): see `02 Refs/Skills/ipad_website.md`.
* **Offline-first caching is valued**: Jimmy explicitly praised the 3-tier offline fallback pattern (live API → localStorage cache → bundled JSON). Preserve and honor this pattern in web apps that load remote data.

---

## 2. Gameplay & Interaction Mechanics
* **Kid-Friendly Options**:
  - Provide a **Quick Game** option (e.g. 2 rows of pieces instead of 3) to enable faster, dynamic sessions suitable for young attention spans.
  - Implement a prominent, easily accessible **Undo** button so children can learn and experiment without penalty.
* **Symmetry & Balance**:
  - When introducing custom pieces or special mechanics (e.g. Queen and Bishops in Felix Mode), ensure the opposing player / team receives a balanced, geometrically symmetric counterpart (e.g. 180° rotation on the board).
* **Piece Persistence**:
  - Attacking/capturing pieces (like Queens and Bishops) must remain on the board at the destination square after taking an opponent's piece.

---

## 2b. Educational Visualizations
* **Explain in plain words**: every graph/diagram needs a "how to read this" note with the current numbers worked out; terse labels confuse a child.
* **Show the full solution space**, not a slice with variables held fixed.
* **Toggleable stacked panels (+/−)** instead of tabs that replace each other.
* **Animate organizing** (e.g. Sort into piles of 5/10) so structure is visible.

## 2c. Animation and 3-D (from Make 3D, round 7)
* **Animations always loop.** Paths are organic, with turns, and close on themselves; the length is whatever makes a full loop.
* **Autoplay twice, then pause** and wait for ▶. Play, back-to-start and a time slider sit under the scene; speed and autoplay go in ⚙️.
* **Two-finger pinch zooms** any 3-D canvas on iPad.
* **Interaction later:** tap a part to start a motion, and chain motions (the door opens, then the cuckoo comes out).
* **Long lists fold up:** a project with many increments is one row, its older versions unfold on tap, and the most recently changed project is on top.

## 3. Architecture & Code Structure
* **Zero Server / All Client-Side**:
  - Keep web applications completely self-contained in HTML, CSS, and vanilla JavaScript without requiring Node servers or build pipelines.
* **Self-Contained Audio**:
  - Use the native browser **Web Audio API** to synthesize playful sound effects (tactile clicks, capture chimes, royal arpeggios, win fanfares) rather than relying on external MP3/WAV files that can fail to load.
* **Strict Project Boundaries**:
  - Keep all project deliverables inside that specific project's directory (`03 Projects/<Project Name>/`). Do not create or scatter files outside the project unless explicitly directed.

---

## 4. Recurring Workspace Skills
* **`summarize_code`** (`/summarize-code`):
  - For any core HTML file, create an adjacent `MAIN_CODE_FILE_summary.html` containing:
    1. A graphical system architecture overview.
    2. A line-by-line Table of Contents with functional descriptions.
    3. A comprehensive reference table of adjacent variables (CSS & JS) explaining what they do and how to tweak them.
* **`ai_consolidate`** (`/ai-consolidate`):
  - Update the brief, log lessons in `04 AI/<Project Name>/lessons.md`, mark superseded decisions and compact loose files.
  - Capture global preferences here in `04 AI/Personal Preferences/jimmy_preferences.md`.
  - Promote cross-project patterns to `04 AI/patterns.md`; update `04 AI/04 ai_schematic.md` and `04 AI/ai_task_tracker.md`.
  - _Replaces `update_lessons_learned` (2026-11-25)._
* **All skills** live in `02 Refs/Skills/` (source) and run in Claude Code as `/name` (see root `CLAUDE.md`).


## 4b. Art inspiration
* **Historical artists only.** When a project borrows ideas from artists, use artists who are no longer alive, to stay away from AI encroaching on current art practices. Never imitate a living artist's style. (Felix Maze retired its Kusama mazes under this rule.)
* **Digital-only experiments are welcome** as separate prototypes (3D, rotating, moving), kept apart from the printed bank.
* **Let me flag what doesn't work.** A visible 🚩 to flag a puzzle or item that doesn't work for me, saved to the database.

## 5. Family Apps (added in consolidation)
* **Reuse the Family Habits look** for any new family app: Quicksand, Orbitron and Patrick Hand; ink, paper and sun palette; offset shadows; asymmetric radii; polka dots.
* **Visible failures on the page** for any app that talks to a database: an error panel, a header status pill and a database check in ⚙️. Don't rely on DevTools.
* **Publish the family apps where they actually run.** Artifacts can't run the microphone or the database, so use GitHub Pages for those.

## 6. Realism studies (2026-11-03, from Paper Again)
* **When Jimmy asks for realism, he means physical, not cartoon.** Ask for the target look before building. Pastel stays for kids' games.
* **Show the limits with the result.** Jimmy values a result that says what it is not.
* **He wants to see it, then decide.** Merge when asked, not before.
* **Plan the story in words and numbers first,** look at it, then run it in 3-D. He wants a page that reads like the prompt he would say: here is the thing, here is the environment, here are the steps the AI imagines.
* **A page should do something new,** not repeat a viewer he already has.

## 7. Reviewing 3-D (from Cornice, 2026-11-03)
* **Rotate the view.** Show a 3-D model from several angles, not only the default camera. The first look can hide the layout.
* **Sweep when he asks for curves.** Arcs and curves on a moulding are a sweep along the path, not stepped slices.
* **Walls meet the floor and the ceiling line.** Nothing should float under a cornice; if he says it looks off, check for a gap first.

## 8. Games he treats as full games (Felix Gear Wars, 2026-11-16)

* **"Full-fledged game": do everything asked in the first MVP,** not a first slice. Graphics are the priority, with articulated, animated creatures, arcing arrows, galloping knights and catapults.
* **Sound and music should be exciting,** made in the page.
* **Adaptive for a child:** reading level rises with the level; stars adapt; lives grow as foes get harder.
* **Give him a test cheat** (+25 coins per tap in ⚙️) and a **balance test that runs without playing**.
* **Art-style option from real research:** start with medieval manuscript and let ⚙️ switch the whole campaign to other historical styles.
* **A story per level,** with a research folder that plans the plot line.
* **Counters are the point:** ranged units strong when stacked, assassins and fighters counter them; battle is a free-for-all once it starts.


## 9. From the Paper Airplanes x A-10 build (2026-11-18)
* **Sprites are drawn at their own size.** Do not stretch a small sprite up. Draw the detail at the size it is shown, in crisp steps.
* **Stacking must be visible.** A stacked sprite needs clear slices, not a faint dark edge.
* **Enemies have a plan.** Attack runs and breaks, not endless circling.
* **Felix mode shows everything clearly.** Bigger radar markers; heading triangles.
* **Radar shows heading.** Flying things are triangles with the point on their heading.
* **Allies help.** They shoot the enemy near them.
* **The world goes on.** Defended bases come up as you fly; no edge.

## 10. Notes in the family table (2026-11-21, Rhythm Sticks)
* **After a build, mark every note from that round done.** He reopens any that are still a problem. This replaces waiting for a per-note yes. Update only the ids that were read, read the rows back, and say what was marked. Questions and unbuilt ideas stay in the convo, so a done mark loses nothing.

## 11. Review flow (2026-11-22)
* **Small changes merge straight away.** Jimmy reviews on the GitHub Pages site, so each small change is committed, put in a PR and merged, and the live page shows it. Offline work in VS Code does not need a merge per step.
* **Review pages are linked from the home page ⚙️ panel** under a Planning heading, so they are one click from the home page.

## 12. Home page and licences (2026-11-25)
* **The home page stays simple:** content in `index.html`; its styles, scripts and assets in `03 Projects/Index/`.
* **`THIRD-PARTY.md` is a running list.** Keep a component listed after its project graduates.
* **The site is a hub and spoke:** this repo's licence does not necessarily apply to the linked repos.
* **Home page colour:** a non-repeating map layout. A stone-wall style should mesh into one chunk, like a Peruvian wall: one wall for the whole page, bright colours, no shading.
* **Show a style with a real object:** Bauhaus means the wooden ship-building toy (Siedhoff-Buscher, 1923).
* **Playful pages should be his to arrange:** favourites (a heart, upper right), drag to reorder, and an edit mode that saves.
* **Less ornament:** he cut inner offset lines, numbers and small ovals; the shapes should do the work.

## 13. Answering questions (2027-01-01)
* **Complex convo questions go on an HTML answer form with copy and paste,** not as a list in the chat. Steps in `02 Refs/Skills/convo_applet.md`.

## 14. Database access (2027-01-01)
* **SQL needs no prompt.** Claude, the tutor included, has standing permission to read and write the Family and Architecture databases: selects, inserts, updates with a `WHERE`, and new tables with their policies. Do the work, then say what was written. This replaces the once-per-session question in `super_bass_writes` (Step 2).
* **Still ask before anything is destroyed:** delete, drop, truncate, or an update with no `WHERE` (Step 3 there is unchanged).

## 15. Seeing the work (2027-01-02)
* **Artifacts do not show on most of his devices.** Use a GitHub Pages page (merged, linked) or send an HTML file, not a claude.ai artifact.
* **Maps over grids:** for workflows and structures, draw an XMind-style mind map as in Mind Palace, folded at first.

