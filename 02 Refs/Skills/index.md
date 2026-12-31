## Purpose

Source of truth for nursery skills. Each is wrapped in `.claude/skills/<name>/SKILL.md` and runs as `/name`.

Updated 2026-11-25.

**Working copies** (edited in `04 AI/Skills/`; a stub stays here):
`access_requests`, `game_controls`, `monthly_checkup`, `remix`, `settings_gear`, `smoke_test`, `summarize_code`, `supabase_setup`

Every other active file here is the real thing. Claude edits it only when Jimmy asks.

---

## Active skills (25)

### Start and design (7)
- **start_project**: mechanical setup of a new seed (folders, `CLAUDE.md`, schematic scaffold, empty convo). Planning follows `02 Refs/Workflow/new project workflow.md`.
- **ipad_website**: design guidance for family play sites on iPad (Track A).
- **pc_website**: design guidance for formal studio and work sites on PC and iPhone (Track B).
- **maximize_canvas**: declutter a page so the main content gets the screen (menus to settings, fit to viewport, phone and iPad checks).
- **settings_gear** *(working copy)*: one ⚙️ button and drawer, opt-in errors at the bottom, database check.
- **game_controls** *(working copy)*: centre-relative drag or lower-left joystick, action buttons lower right.
- **research_topic**: research at a chosen depth (eli5, 101 to 501), saved in the project's research folder.

### Data safety (1)
- **super_bass_writes**: ask once per session before writing to the Super Bass table; ask again for every delete, drop or truncate.
- **tutor_notes**: retrieve the tutor's notes for the current repo from the family database, and report back.
- **review_tickets**: open a ticket (a database ticket, not a GitHub issue), or pull a repo's open tickets from `mc_repo_notes`, triage them, and record taken, done or dropped with a reply. Triage only; nothing is built without a yes. Command `/review-tickets`.

### Code and quality (5)
- **summarize_code** *(working copy)*: `<file>_summary.html` with architecture, table of contents and tweakable variables.
- **simplify_code**: split large files into css/js/html and simplify; then runs summarize_code.
- **smoke_test** *(working copy)*: headless check at three screen sizes.
- **privacy_check**: scan for private data and secrets before every commit and publish.
- **bake_cache**: precompute slow results into a script-tag cache with a fingerprint.

### Data, feedback and AI (5)
- **supabase_setup** *(working copy)*: inspect the live schema, design tables and policies, apply the migration.
- **access_requests** *(working copy)*: ask-for-access flow without open sign-up; roles.
- **feedback_loop**: capture notes in the page, turn them into work, consolidate. Commands: `/feedback-loop`, `/feedback-notes` (capture), `/review-notes-and-update` (process).
- **convo_applet**: turn one convo round into an answer page (an applet): answers saved to the page's database, read back and copied into the convo. Follows `convo answer page.md`. Rounds of 5 or more questions also get a self-contained HTML answer form (`scripts/convo_html.py`) to copy back into the chat. Command `/convo-applet`.
- **ai_json_loop**: draft structured content in any AI chat; the page builds the prompt, checks the pasted JSON and applies it with undo.
- **clean_up_databases**: tidy the Family and Architecture databases: advisors and unused objects (report first), register every table after reviewing repo requirements, fix flagged privacy and status items in linked repos. Nothing dropped without a go-ahead.

### Knowledge and project life (5)
- **ai_consolidate**: take stock, update briefs and lessons, mark superseded facts, compact loose files.
- **claude_review_project**: bring an existing project to current conventions.
- **remix** *(working copy)*: nursery version of a linked site or repo, combined with another ("A x B").
- **graduate_project**: move a project to its own repo, with checklist.
- **monthly_checkup** *(working copy)*: monthly review of status, security, privacy and skills.

### Lives with its project (1)
- **pm_check**: `03 Projects/Shimmy Specs/.claude/skills/pm_check.md`; run from the root as `/pm-check`.

---

## Not skills

- Workflow guides, in `02 Refs/Workflow/`: `new project workflow.md`, `project_track.md` (decision guide and panel code), `family_project_track.md`, `architecture_project_track.md`, `convo answer page.md` (decision rounds answered on a page).
- Tools, in `scripts/`: `privacy_scan.sh` (privacy_check), `sql_paste_check.py` (for SQL pasted by hand), and `anim_capture.js`, `frames_to_gif.py`, `sticker_cut.py` (used only by retired skills; kept).
- Retired skills: `deprecated/index.md`.

## Adding or retiring a skill

- Add: the `.md` here, a wrapper at `.claude/skills/<name>/SKILL.md`, a line above, and the list in the root `CLAUDE.md`.
- Retire: move the `.md` to `deprecated/`, add a row to `deprecated/index.md`, make the wrapper a `[DEPRECATED]` stub (with `disable-model-invocation: true`) or remove it, and fix references.
- `show_mockups.md` (`/show-mockups`): show every screen of an app at phone and tablet size, with sample data, as overview sheets for review. Never merges. Scripts in `03 Projects/Massage Map/tests/` (`mockups.js`, `mockup_sheets.py`).
