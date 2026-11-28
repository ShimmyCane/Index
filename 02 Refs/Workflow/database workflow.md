# Database Workflow

How a nursery project gets its database: plan, test, apply, record. Use it with `/supabase-setup` (which does the work) and the conventions in `04 AI/Supabase/brief.md`. Run it once a project needs data beyond the device (see `new project workflow.md`, step 3).

Two records are kept for every project with a database:

| Record | Where | What it answers |
|---|---|---|
| Workflow (this file) | `02 Refs/Workflow/database workflow.md` | How to set up a database |
| `database.json` | `03 Projects/<Project>/database.json` | What is in the database for this project, and why |

The project's `database.json` is the index of its tables. The registry table in the database (`app_table_registry`) is the live index; `database.json` adds the intent and the status, which the database does not hold.

## Steps

1. **Name the project's database.** Family projects (Track A) use the Family project (`twvqvutrcobedvuhnzxq`). Architecture projects (Track B) use the Architecture project (`xabgankckrcuhcgdolrg`). Record it in `database.json`. Do not create a new Supabase project unless Jimmy asks.

2. **Inspect what is live.** Before designing anything, list the existing tables, their policies and their registry rows. Other apps share the Family project. Check the names so the new prefix does not collide.

3. **Write down the intent.** For each table, one sentence: what it holds and who reads or writes it. Add it to `database.json` with status `planned`.

4. **Design the tables.** Add the checks in `data checks workflow.md` (ranges, types, foreign keys). Prefix every table with the app slug (`mm_`, `adv_`, `fmz_`). Turn on row-level security. Revoke `anon` unless the table is public reference text. Write the policies with `auth.uid()` or a helper function. Never put an email address or a password in SQL or the repo.

5. **Generate the SQL from one script.** Keep table definitions and seed rows in separate files. Generate the migration, the rolled-back test and the verify file from one script, so the same definitions are not hand-copied three times. Seed rows come from a JSON file, and the browser test fixture is built from the same rows.

6. **Rolled-back test on the live project.** Run the test file in one `execute_sql` call. It must end with `rollback`, and every check must pass. Combine the checks into one final select, because `execute_sql` returns only the last statement's result.

7. **Apply.** Use `apply_migration` with the same SQL, minus the test checks. Give it a clear snake_case name. Migrations must be re-runnable (`create table if not exists`, `on conflict do update`).

8. **Verify.** Read back the row counts, the RLS flag, the policies and the registry row. Check `app_table_unregistered` is empty.

9. **Update `database.json`.** Set status `applied`, the date, the row count and the file paths. Update `04 AI/Supabase/brief.md`.

10. **Test the app against the database.** Run the headless smoke test with fixtures (so it does not depend on the live database), and check the live anonymous read with the publishable key. A `401` from a local `file://` page is not proof of a live fault; check the REST call first.

11. **Record lessons.** Anything reusable goes to `04 AI/Supabase/lessons.md`. Project-specific lessons go to `04 AI/<Project>/lessons.md`.

## Rules

- Never store a service-role key or a password in the repo. The browser uses the publishable key only.
- Family data is read and written only after family sign-in is built. Reference text (names, techniques) can be read by everyone.
- Do not paste SQL by hand into the editor unless the tools are unavailable. If they are, write the test, migration and verify files and hand Jimmy the paths; mark the table `not verified` until he confirms.
- Changing or dropping a table: check who depends on it in `app_table_registry` first.

## `database.json` format

One file per project, at `03 Projects/<Project>/database.json`. Keep it to facts a reader needs: no personal details, no emails, no keys.

```json
{
  "project": "Project name",
  "database": {
    "name": "Family",
    "project_id": "twvqvutrcobedvuhnzxq",
    "app_slug": "app-slug"
  },
  "updated": "YYYY-MM-DD",
  "tables": [
    {
      "name": "prefix_table",
      "intent": "One sentence: what it holds and who reads or writes it.",
      "access": "anon read | signed-in read | owner write | own rows only",
      "status": "planned | applied | not verified",
      "applied": "YYYY-MM-DD or null",
      "rows": 0,
      "files": ["supabase/001_name.sql"]
    }
  ],
  "functions": [],
  "notes": ""
}
```

- `status` changes as the workflow moves: `planned` → `applied` (or `not verified` if the tools were unavailable).
- `rows` is the count at the last check, not a live figure.
- Update the file in the same change as the migration.

## Linked from

- `02 Refs/Skills/start_project.md`: when a project later takes a database, create `database.json` from the format above and follow this file.
- `02 Refs/Workflow/new project workflow.md`, step 3: the plan step points here.
- `/supabase-setup` (`04 AI/Skills/supabase_setup.md`): the skill follows these steps.
