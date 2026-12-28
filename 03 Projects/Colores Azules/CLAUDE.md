# Colores Azules

This repo is public: treat every commit as published. Stand-alone; it does not depend on any other repo.

## Read first
- `schematic.md`: design and requirements
- `ai/brief.md`: current state and decisions
- `ai/lessons.md`: lessons learned
- `convo/`: Q&A rounds (never compacted; start a new version instead)
- `supabase/`: SQL for the `ca_` tables (applied)

## Rules
- **Privacy:** never commit family or financial data, real names beyond a first name, school or location details, credentials, or private documents. Check photo sources before linking. A `private/` folder never travels.
- **Keys:** Supabase publishable key only, in browser code. Never a service-role key or password.
- **Tables:** prefix `ca_`. Owner-only access via `platform_is_owner()`, never an email.
- **Storage keys:** start with `colores-azules-`.
- **Data files:** load with a version query (`?v=N`) and bump it with each change.
- **Version log (every merge):** add a line to `CHANGELOG.md` (newest first) and to `VERSION_LOG` in `index.html`. Bump the build number in the header (`id="ver"`) in the same change.

## Skills
- `review-notes-and-update` (`.claude/skills/review-notes-and-update/SKILL.md`): turn saved feedback notes into project work.
- `review-tickets` (`.claude/skills/review-tickets/SKILL.md`): pull, triage and record tickets for this repo.
