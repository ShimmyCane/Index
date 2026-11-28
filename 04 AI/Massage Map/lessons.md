# Massage Map: lessons

- 2026-11-25: The start-project skill needs a project name. The request did not name one, so I asked instead of inferring it. Ask for the name first next time.

## 2026-11-28: SQL work on Massage Map

- Generate the family, names and techniques SQL from one script each (`supabase/make_parts.py`, `supabase/make_family.py`). Hand-copying the same DDL into three files is what made the process slow.
- Keep the names and techniques as JSON rows; the seed is then one re-runnable block, and the browser fixture is produced from the same rows.
- Run the rolled-back test on the live Family project in one call, then apply with the migration tool. Summary of this round: names (64), techniques (16) and the family tables all applied the same way, with checks reading back afterwards.
- The earlier draft family SQL (flags and ratings) was never pasted; it was replaced by choices and notes plus feedback before anything was applied. Check what is live before writing new tables.
- Headless tests should serve the names and techniques from the fixtures, and cover the offline case. They must not depend on a live database.
