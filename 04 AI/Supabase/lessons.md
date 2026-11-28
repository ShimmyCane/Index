# Supabase — Lessons Learned

Generic lessons from running a shared Supabase project for several small apps. Project names are sources only. Project references, keys and table state are not recorded here.

## Check before you change

1. **Read the live schema, not the repo's schema file.** A repo schema had drifted: a column name was different, a field was missing, and a check constraint blocked a feature the UI offered. Query `list_tables` and `pg_policies`, then diff.
2. **Look at what's already in the project before designing.** An existing shared table may already hold the data a new table would duplicate. Link to it rather than copying it.
3. **Re-list migrations and tables right before applying.** Another session may have changed the project. Never touch objects you did not create.

## Doing the change

4. **Generate insert values from the source** with a quoting function, such as `format('%L', …)`, instead of retyping them. It keeps unusual characters exact.
5. **Prove a copy with a checksum.** Compare `md5(string_agg(concat_ws('|', …), E'\n' order by id))` over the same fields in both places, plus row counts and balances. Matching checksums beat eyeballing.
6. **Keep the old id in a column** (unique) until sign-off. It makes an insert re-runnable with `on conflict … do nothing` and makes reconciliation possible. Drop it afterwards.
7. **Test security and logic inside a rolled-back transaction.** Use a `do $$ … raise exception 'RESULT: …' $$` block to run inserts, calls and assertions, and return results in the error message. Confirm with a count query that nothing persisted. Use `set local role anon` or `authenticated` to test RLS, and `set_config('request.jwt.claim.sub', …, true)` to fake the user.

## Tooling quirks

8. **A migration call can time out without applying anything.** One migration timed out 60 seconds after an idle database. Check what was created (`pg_class`, `pg_policies`, `list_migrations`) before retrying. Small migrations worked; larger ones went through `execute_sql`. Keep the full SQL in the repo, because the migration history can end up incomplete.
9. **Create tables with RLS enabled in the same step.** If a later step fails, a table with RLS on and no policies is locked, which is safe. A table with RLS off is open.
10. **Revoke default grants from `anon` explicitly.** New tables in `public` are granted to `anon` and `authenticated` by default. RLS is the only guard until you revoke.

## App-side

11. **A form option implies a database rule.** A field labelled "Adjustment (+/−)" needs negative amounts allowed. A rule of "amount > 0" would reject them. Read the UI for what it promises.
12. **Anything the browser creates needs a database guard against duplicates.** Client-side monthly work done by whichever device opened first raced. A partial unique index plus ignoring error `23505` in the app fixed the race.
13. **Test a changed front end with a stand-in client that enforces the real schema.** Use the real app code and real rows, in a headless browser, with a fake client that rejects unknown tables and columns. It cannot test a real login, so say so.
14. **Shared logins are a hidden dependency.** If a shared project has one auth user, two apps may sign in as the same person. Check the login before switching an app over.
15. **Register what you create.** A function or table that the app uses but that is not registered will not show up in the unregistered check. Register it in the migration.

## Added from Make 3D (2026-11-02)

16. **The sandbox proxy may block the Supabase host.** A curl from the sandbox to `*.supabase.co` returned 403 at the proxy. Test RLS through `execute_sql` instead, switching `role` and the `request.jwt.claims` setting inside one statement that ends in a `raise exception 'RESULT: …'` so nothing persists. Confirm afterwards that the table does not exist.
17. **Anon revoke has to be explicit.** `revoke all … from anon` in the same migration as the policy. Check `pg_class.relrowsecurity`, the policy count and the anon grants after applying.


## Added from 中文筆畫 (2026-11-10)

18. **Notes: device first, then the family table.** Save every note to the device, then send it with `POST` to the table when signed in. Use `Prefer: resolution=ignore-duplicates` and batches of 200, so a note sent twice stays one row. Keep the note's own `id` and time.
19. **Sign-in is a form in ⚙️, not a separate page.** Email and password go to `/auth/v1/token?grant_type=password`. The session (access and refresh tokens) is kept on the device. Retry once after a `401` with the refresh token; sign out if the refresh fails. Never store the email or password in the repo.
20. **Test the anon lockout in one block.** `set local role anon` then `select` inside a `do $$` block, catch `insufficient_privilege`, and `raise exception 'RESULT: …'`. This proves the lockout without a real account.
21. **Say what a real sign-in did not test.** A stand-in test proves the form and the notes path. Only Jimmy's own sign-in on a device proves the family login.

## 2026-11-28: streamlining SQL for a small app (Massage Map)

What was slow: each table went through the same cycle by hand (write SQL, copy it into a test, copy it again into the migration, re-read it to check it matched, then paste it a third time to the live database). Long SQL was pasted through the tool several times, which costs time and risks typos.

Lessons, in the order to use them:
1. Keep one source per table. A small `*.json` of rows plus a `make_*.py` generator that writes the migration, the rolled-back test and the verify file. Re-running the generator is cheaper than editing three copies, and the test is guaranteed to contain the migration exactly.
2. Keep schema and seed data in separate files. Re-running a seed (`on conflict do update`) is safe; re-running schema is not needed. Seeds grow (64 rows here), so they should not sit inside the schema file.
3. Test once, on the live project, inside `begin ... rollback`. Put the migration, the checks and a read-as-anon count in one `execute_sql` call. This is one paste, not two, and it proves the same SQL that will be applied.
4. Apply with the migration tool using the same text. For additive changes that passed the test, this is the only other paste. A single-paste route (test with commit at the end) is possible for additive changes when the owner says so.
5. The SQL tool returns only the last statement's result. Put every read-only check into one `select` with subqueries, so one call shows all of them.
6. Rehearse locally first when the live project is slow to reach: a local Postgres 16 with Supabase-like roles (`anon`, `authenticated`, `auth.uid()`, default grants) and the registry template. The local run catches most errors without touching the shared database.
7. Count what the test prints. Twice the summary line said "11 checks" when 10 ran. Generate the count from the file (`count of "raise notice 'PASS"`), never type it by hand.
8. Negative control: weaken one policy on purpose and check the test fails. It takes one command and proves the test can fail.
9. Check YAML after editing a CI workflow (`yaml.safe_load`); a colon in a step name broke it once.
10. Local cluster: check `pg_ctl status` before a rehearsal. The sandbox restarted the server between steps and the first run failed for that reason alone.
11. Record applied state in `04 AI/Supabase/brief.md` at the same time (table, rows, date, how it was applied), so nobody has to re-check.
22. **Keep the CI table list in step with the schema.** The leftover check in CI listed the table names of an earlier draft, so it failed on tables that were meant to exist. When a table is added or renamed, update that list in the same change, or generate it from the migration.
23. **One login, several people: use a membership table, not a column.** Make `mm_members` one row per (login, person) and write policies as `mm_is_member(person)` (security definer, `auth.uid()` inside). The unique keys and `on_conflict` then name the person, so two people using one login do not overwrite each other. _(Massage Map, 2026-11-28)_
24. **Make every constraint change re-runnable.** Migrations run twice in CI. `drop constraint if exists` before each `add constraint`, and `drop policy if exists` before each `create policy`. The first draft failed only on the second run. _(Massage Map, 2026-11-28)_
25. **Foreign keys to the names table stop bad spot names at the database.** Before adding one, compare every value the app can write with the table; a script found all 76 drawn spots present, so the constraint could not reject real data. _(Massage Map, 2026-11-28)_
26. **The test file must contain the migration.** A rolled-back test that leaves out the migration proves less than the migration it guards. Generate the test from the same text. _(Massage Map, 2026-11-28)_
