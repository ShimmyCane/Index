# English Class: AI brief

**Updated:** 2026-12-28 · **Status:** Build 2026-12-23-23 (Story steps and Books we read together added; see `books/README.md`). Lessons: `lessons.md`.

## What it is
A family-track applet for one learner: reading and writing with AI as a diagnostic editor. Generic content (passages, prompts, drills, rubric) lives in the repo. The learner's own record and tutoring plan live in the Family database (`ec_*`).

## Decisions
- Track A (family play), Family database. Answers in `convo/convo v0.2.md`.
- No AI key in the page (H4). The critique step is a paste loop: the page builds a prompt, the user runs it in any AI chat, and the page checks the reply and refuses any that rewrite text.
- The page is classic scripts and a bundled content file, so it works from file:// (H6, A23). Content is built by `tools/build_content.py`, which refuses bad content.
- Feedback notes box is built (⚙️ drawer): saved on the device, and sent to the shared family `gen_notes` table when signed in. Identifier `EC-…`, project `English Class`.

## Lessons to apply
- F1 Keep frequent actions in fixed spots: four module cards at the top, ⚙️ fixed lower right.
- F2 Undo is a core mechanic: partly. Answers persist while typing; a full undo is not built.
- F3 Explain in plain words: "How to read this" notes on each panel.
- F6 Fewer, distinct options: four modules, no extra menus.
- F7 Do not spoil the answer: intake answer keys open only on "Show notes".
- F9 Short labels: card titles and short tags.
- F12 Light pastels, bold borders, offset shadows: family look (ink, paper, sun).
- L1 Content separate from the engine: `content/lessons.json` and `js/app.js` are separate.
- L2 Content QA is its own discipline: `tools/build_content.py` checks ids, questions, rubric and links.
- L3 Every answer key traces to its passage: each key quotes or points to the passage sentences.
- L4 Short, separate passages: two passages, four questions each.
- L5 Keep questions apart from the knowledge map: stable ids (P1-Q1, S1-W2).
- L8 Answer pages beat inline answers for decision rounds: used for the convo rounds where the user answers inline (noted).
- L9 Feedback marked done, not deleted: notes are marked done, never deleted.
- L10 Feedback notes belong on the item: each note stores the panel it was written in.
- L17 Family details are a device setting, never content: the profile is in the database and the Settings drawer, and the repo holds nothing personal.
- W1 Clarify before building: convo v0.1 asked seven questions; answers recorded in v0.2.
- W2 Verify on the real thing: rolled-back SQL test on the live Family project; headless smoke test at 390 and 768 px.
- W3 "What should never happen": a learner's details or emails in the repo; a rewritten sentence passed as feedback; AI keys in the page.
- W7 Set the track first: Track A, chosen in convo v0.2.
- W13 Lessons from past work, never the past work: nothing from other projects' data is in this repo.
- W20 Feedback as numbered wishes and bugs: notes carry an identifier and a status (open or done).
- W21 Versioned convo files: `convo v0.1.md` kept; answers in `convo v0.2.md`.
- H1 GitHub Pages for what needs a device or a database: the page is on Pages; the database is the Family project.
- H2 Offline-first when data is remote: saves go to the device first; the database is used when signed in.
- H3 Offline is not an error: the page says "This device only", not an error.
- H4 Keep AI keys out of the browser: paste loop, no key.
- H5 Bundled data copy for double-click use: `js/content.js`.
- H6 Classic scripts for file:// pages: no ES modules.
- H8 Prefix storage keys per app: `ec.v1.` prefix.
- A10 Put the build number on every script link: `?b=2026-12-11-1` on the CSS and both scripts, shown in Settings.
- A22 Read the constraints before you write a script: read the family_members columns and the registry columns first.
- A23 A shared page must be self-contained: content is bundled, no fetch of a local data file.
- S1 Read the live schema: family_members and existing ec_ tables checked before the migration.
- S3 Enable RLS in the same step as the table: RLS on in the migration.
- S4 Revoke default anon grants: anon revoked on every ec_ table.
- S5 Never a sign-in email in a public migration: ec_members links by user id, set by hand.
- S8 Only the publishable key in browser code: `sb_publishable_...` only.
- S9 Test security inside a rolled-back transaction: test_001_ec_family.sql, passed before apply.
- S11 Shared project, prefixed tables, a registered owner: `ec_` prefix and eight registry rows, app `english-class`.
- Round 2 (convo v0.3): one shared family login is the admin, so the policies allow any linked login and rows carry `member_id`. Recorded in `database.json`.
- S14 Check the registry convention first: app_table_registry in this project.
- S17 Let the database refuse everything except named functions: RLS with own-row policies, two security-definer helpers.
- P1 One gear everywhere, lower right: ⚙️ drawer with sign-in, profile, checks, Show errors.
- P2 Errors opt-in, at the bottom, behind ⚙️: errors always logged; shown at the bottom when "Show errors" is on.
- P4 Build every option from one settings object: the drawer options are read and saved in one place (partial).
- P8 Check every page at phone width: headless run at 390 and 768 px, zero overflow.
- P15 Targets at least 48 px: buttons and cards are 56 to 106 px.
- P17 Collapsible panels keep the header visible: panels remember state per device.
- P20 Panels toggle, they do not replace each other: stacked panels with ▸/▾.
- T2 Validate edits: `node --check` after each JS change.
- T3 Zero JS errors after each change: smoke run, zero page errors.
- A24 Count the requests a page makes: the page makes no requests until a save or sign-in; fonts are the only outside requests.

## Open
- Feedback notes: the family `gen_notes` table is readable by every signed-in family member, so notes must not hold personal details (said in the drawer).
- Error ledger counts are per device; across devices they would need a merge (noted in code).
- Week 2 model paragraph and passages are original text, not from published sources.
- The family sign-in link must be inserted by hand (`ec_members`) before any row can be written.
- **Story steps (2026-12-22):** K-5 lessons at `kids/`, data in `content/k5.json`. Not yet tried by a child or on an iPad; the reading levels are unmeasured.
- **Look (2026-12-23):** plain reading look, overriding the pastel family style for this app at Jimmy's request.
