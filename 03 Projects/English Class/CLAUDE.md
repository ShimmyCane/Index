# English Class

A family tutoring applet in plain HTML, CSS and JavaScript, served from GitHub Pages. This file stands alone; it does not depend on any other repo.

## Skills
`/review-notes-and-update` (feedback notes) and `/review-tickets` (ideas and fixes left for this repo), both in `.claude/skills/`.

## Read first
- `schematic.md`: design and requirements.
- `convo/`: question-and-answer rounds. Never compact or rewrite an old round; start a new version instead.
- `ai/brief.md` and `ai/lessons.md`: current status and lessons learned.
- `research/`: research behind the practice exercises.

## Rules for this repo
- **Public repo.** Anything committed here can be seen by anyone. Never commit family or personal details, real names beyond a first name, school or location details, health details, credentials, or private documents. Keep a `private/` folder out of git (it is excluded by `.gitignore`).
- **Keys.** Only the Supabase publishable key (`sb_publishable_...`) may appear in browser code. Never a service-role key or a password.
- **Database.** Tables use the `ec_` prefix and row-level security, with anon access revoked. Sign-in links a family login to a member by hand; no sign-in email goes in a migration.
- **Device storage.** Keys use the `ec.v1.` prefix so this app never collides with another app on the same origin.
- **Builds.** Every merge that changes the app bumps the build label in `index.html`, the `?b=` labels, `BUILD` in `js/app.js` and the version log.
- **Privacy check.** Review staged files for personal details before each commit.
- **Content.** Passages come from public-domain sources listed in `content/sources.json`. Generated files (`js/content.js`, `js/passages.js`) are rebuilt by `tools/`, never edited by hand. `js/k5.js` comes from `content/k5.json`; `books/*.html` and `*.pdf` come from `content/books/` (see `books/README.md`).
