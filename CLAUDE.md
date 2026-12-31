# Index — Claude Code guide

## What this repo is

A **public nursery** for small programs. Each project starts in `03 Projects/<Project>/` as a seed. When one matures, it is copied out by hand into its own repo and built up there. The nursery keeps lessons, skills and templates in one place so the next project starts faster.

This repo is public. Anything committed here can be seen by anyone, so treat every commit as published.

Its private counterpart is `ShimmyAI`, a private repo where family and personal work happens. Skills and lessons were pulled over from there. Private material stays there.

## Licence

This repository is GPL-3.0 (`LICENSE`). Third-party files keep their own licences, listed in `THIRD-PARTY.md`. That list is a running record: add a row when a component comes in, and never delete one when its project graduates. The home page is a hub: this licence does not by itself cover the repos it links to.

## Folder map

| Folder | Purpose | Who edits |
|---|---|---|
| `02 Refs/` | Human-curated skills (`Skills/`) and workflow notes (`Workflow/`). Source of truth for skills. | Jimmy. Claude edits **only when asked** |
| `02 Refs/lessons_volume.html` | The lessons book, for Jimmy to read and comment on. **Generated** by `04 AI/lessons_library/build.js` from the Markdown in `04 AI/lessons_library/`. Claude rebuilds it (with the build script) and never edits it by hand. | Generated. Edit the Markdown sources, not the page |
| `03 Projects/<Project>/` | Nursery projects: code, `schematic.md` (design), `convo/` (Q&A history), `CLAUDE.md` (pointer) | Claude + Jimmy |
| `04 AI/` | Claude's working folder: `lessons_pool.md` (consolidated lessons), `patterns.md`, preferences, tools notes, per-project `brief.md` + `lessons.md` | Claude |
| `03 Projects/Index/` | Not a nursery seed: the styles and scripts of the home page (root `index.html`) | Same rule as `index.html` |
| `.claude/skills/` | Thin wrappers pointing to `02 Refs/Skills/*.md`, so skills run as `/name` | Claude, when a skill is added in 02 |
| `.claude/agents/` | Helper agents on cheaper models: `repo-scout` (reads repos for the checkup), `lessons-librarian` (files lessons learned) | Claude |
| `01 Planning/` | Dated check-up reports (`monthly_checkup_<date>.md`) and repo size snapshots (`repo_sizes_*`, `repo_sizes_history.csv`) | Claude, via `/monthly-checkup` |

`readme.md` is human-only. Never edit it.

`index.html` (the nursery home page), with its styles and scripts in `03 Projects/Index/`, is human-only. Claude changes it only when Jimmy specifically asks for that change, and only the change he asked for. The standing exception: `/start-project` adds a new project's tile to the Nursery list with its first build (Jimmy reviews from that link).

## Before starting work on a project

1. Read `03 Projects/<Project>/schematic.md` and the latest file in `03 Projects/<Project>/convo/`.
2. Read `04 AI/<Project>/brief.md` and `lessons.md` if they exist.
3. Skim `04 AI/lessons_pool.md` and `04 AI/patterns.md` for reusable lessons.

## Conventions

- **Conversations:** ask clarifying questions in `03 Projects/<Project>/convo/convo vX.Y.md`. Jimmy answers inline. Never compact or rewrite an old convo; start a new version instead.
- **Tickets:** "open a ticket" means a database ticket (`/review-tickets`, section 5), not a GitHub issue.
- **Project boundaries:** deliverables stay inside `03 Projects/<Project>/`. AI notes go in `04 AI/<Project>/`.
- **Briefs and lessons:** after meaningful work, update `04 AI/<Project>/brief.md` and append to `lessons.md`. Promote anything reusable across projects to `04 AI/lessons_pool.md`.
- **Indexes:** when adding or moving files, update the folder's schematic (`02 refs_schematic.md`, `03 projects_schematic.md`, `04 ai_schematic.md`).
- **Versions:** git is the history. Don't create `V1/`, `V2/` copy folders unless Jimmy asks.
- **Before every merge:** bump the version, set every script link to it, tint the page background slightly, and add a version-log line. Steps in `02 Refs/Workflow/before merge checklist.md`.
- **Maturing a project:** when a project is ready to leave the nursery, run `/graduate-project`. Jimmy copies it into its own repo and turns on Pages by hand; Claude prepares the folder, updates the home page link and the database registry, and removes the nursery copy once the new site is live. Claude does not create new repos unless asked.
- **Stack defaults for kids' web apps:** plain HTML/CSS/JS, no build step, GitHub Pages. Add Supabase only when data must persist. See `02 Refs/Skills/ipad_website.md` and the preferences below.
- **New projects:** `/start-project` sets up the folders, including a project `CLAUDE.md`. `/claude-review-project` brings an existing project up to these conventions.

## Privacy (public repo)

- **Never commit** family or financial data, real names with personal details beyond a first name, school or location details, health details, credentials, or private documents. Use synthetic or redacted samples.
- Never commit secret keys. Supabase *publishable* keys may appear in browser code. Service-role keys and passwords may not appear anywhere in the repo.
- Run `02 Refs/Skills/scripts/privacy_scan.sh --staged` before every commit (or `/privacy-check`). Owner-only database rules use `public.platform_is_owner()`, never an email (see `04 AI/Supabase/platform_owner.sql`).
- Convo files are public too. Keep personal details out of them.
- If a project needs private data, put it in a folder named `private/` under its project folder. `.gitignore` excludes those folders.
- If unsure whether something is private, ask Jimmy before committing.

## Skills

Run as `/name`. Each wraps `02 Refs/Skills/<name>.md`, which is the version to edit, except the eight working copies in `04 AI/Skills/` (access_requests, game_controls, monthly_checkup, remix, settings_gear, smoke_test, summarize_code, supabase_setup). Those are edited in `04 AI/Skills/`, and their `02 Refs` files are stubs. See `02 Refs/Skills/index.md`; retired skills are in `02 Refs/Skills/deprecated/index.md`.

`start-project` · `ipad-website` · `pc-website` · `settings-gear` · `game-controls` · `research-topic` · `summarize-code` · `simplify-code` · `smoke-test` · `privacy-check` · `bake-cache` · `supabase-setup` · `access-requests` · `feedback-loop` (with `feedback-notes` to capture and `review-notes-and-update` to process) · `ai-json-loop` · `convo-applet` (answer a convo round on a page) · `ai-consolidate` · `claude-review-project` · `remix` · `graduate-project` · `monthly-checkup` · `tutor-notes` (notes from the tutor for this repo) · `review-tickets` (tickets other programs and sessions left for this repo) · `pm-check` (lives in Shimmy Specs)

Workflow guides (not runnable skills), in `02 Refs/Workflow/`: `new project workflow.md`, `project_track.md` (decision guide), `family_project_track.md`, `architecture_project_track.md`, `database workflow.md` (how a project's database is set up; each project keeps a `database.json` of its tables and intents), `data checks workflow.md` (how data is checked at each entry point).

Supabase conventions and the app registry live in `04 AI/Supabase/`.

## Jimmy's preferences (always loaded)

@04\ AI/Personal\ Preferences/jimmy_preferences.md
