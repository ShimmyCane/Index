# Massage Map: lessons

- 2026-11-25: The start-project skill needs a project name. The request did not name one, so I asked instead of inferring it. Ask for the name first next time.

## 2026-11-28: SQL work on Massage Map

- Generate the family, names and techniques SQL from one script each (`supabase/make_parts.py`, `supabase/make_family.py`). Hand-copying the same DDL into three files is what made the process slow.
- Keep the names and techniques as JSON rows; the seed is then one re-runnable block, and the browser fixture is produced from the same rows.
- Run the rolled-back test on the live Family project in one call, then apply with the migration tool. Summary of this round: names (64), techniques (16) and the family tables all applied the same way, with checks reading back afterwards.
- The earlier draft family SQL (flags and ratings) was never pasted; it was replaced by choices and notes plus feedback before anything was applied. Check what is live before writing new tables.
- Headless tests should serve the names and techniques from the fixtures, and cover the offline case. They must not depend on a live database.

## 2026-11-28: dot map, positions, one family sign-in (consolidated)

- A review before adding features found an exact duplicate (the leg plate was a copy of the ankle plate), an unused export, and the same storage helpers in two scripts. Look for these first; they cost more to maintain than to fix.
- The database is the place to enforce rules. The browser checks help the user; the constraints and foreign keys protect the data from every other path.
- A "single sign-in" with two people needs a membership table (login, person), not a login-to-person column. The first version of migration 006 did not carry through to the unique keys; the upsert `on_conflict` must name the person, not the login.
- Migrations run twice in CI (apply, then re-run). Every `add constraint` needs a `drop constraint if exists` before it. The failure showed only in CI, because a local rehearsal was not possible in this sandbox.
- The CI leftover check had to learn `mm_adjust` again. Add each new table to that list in the same change.
- Tests in Node need the browser's `MM` global set explicitly (`global.MM = window.MM`); in a browser `window` is the global object.
- Before merging a PR, check the description against the current state. PR #293's description still said the names were not applied after they were.
- A worker restart cut a shell command short with no output. Check `git status` and the last commit before retrying; here the tree was clean and the push had gone through.
- The local Postgres cannot start as root in this sandbox (`pg_ctl` needs an unprivileged user). CI is the rehearsal of record here.
