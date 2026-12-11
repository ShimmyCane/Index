# Clean up databases (plain words, run when asked)

Purpose
Tidy the two live Supabase databases (Family and Architecture), register every table with the project that uses it, and fix the flagged privacy and status items in the linked repos. Each step is checked before and after, and nothing is dropped or deleted without Jimmy's go-ahead.

When to use
- When Jimmy asks to clean up the databases, or after a monthly checkup flags items.

Input
- Nothing. Start from `01 Planning/` (the latest monthly checkup) and the live databases.

Hard rules
- Never drop a table, delete rows, or change data without a go-ahead. Report candidates only.
- Revoke or grant a function only after checking which policies use it (see step 1).
- Dashboard settings (sign-up, leaked-password protection) cannot be changed from here. List them as manual steps.
- REST calls made from the Claude sandbox are authenticated by the proxy and do not test anonymous access. Test anonymous behaviour with a role switch inside a rolled-back transaction (`set local role anon`).
- Public repo: never write a real name beyond a first name, an email, a key, an age, a school or a location into any file, commit or PR.

Steps

1. **Clean up (read first, change second).**
   - List live tables in both projects, with row counts.
   - Run the security advisors on both projects.
   - For each advisor finding that is a function callable by `anon`: list the policies that use the function (`pg_policies`). If any policy is for `anon`, stop and report. Otherwise: `revoke execute ... from public, anon;` then `grant execute ... to authenticated;` (keep `authenticated` if policies need it).
   - Test each change as role `anon` in a rolled-back transaction. The test must show "permission denied" for the function.
   - List candidates for removal: empty tables not named in any repo's SQL, and leftover test rows. Report them and wait for a go-ahead.

2. **Register tables (review repo requirements first).**
   - For each linked repo that touches a database, read its SQL, `schematic.md` and `database.json` (if present). Note which tables it owns and which it only reads.
   - Compare with `app_table_unregistered` in each project.
   - Insert the missing rows into `public.app_table_registry`: `app`, `object_name`, `object_type`, `access` (`owner` or `reads`), `description`, `repo`. Insert only. Never change existing rows without a go-ahead.
   - Done when `app_table_unregistered` returns no rows in both projects.

3. **Fix privacy items** (public repos first, then private).
   - Current list (from `01 Planning/monthly_checkup_2026-12-11.md`):
     - Speech-Therapy: an age and a daily time in the schematic. Remove or make general.
     - Learning-Kangaroo: children named with grade levels. Keep first names only and make the levels general.
     - Map-Photos: a campus walk mentioned. Remove any school or location detail.
     - Proposal_Drafter (private): check for studio client material; remove anything that identifies a client.
     - Adventure: family story content. Keep first names only, or move the content to a private folder.
   - For each: add the repo with `add_repo`, read the flagged file, change only the flagged text, run `02 Refs/Skills/scripts/privacy_scan.sh --staged`, then test (smoke test for any page).
   - Open a draft PR (repo template first), then merge once the checks pass. If a change is not clearly safe, leave it and ask.

4. **Fix status items** (from the same checkup).
   - Repos whose status line says "not applied" but whose tables are live, or whose status is stale: What to Cook, Better Parenting, Our Family Compass, Make 3D, Speech Therapy.
   - Change only the status line in `schematic.md` or `CLAUDE.md`. Nothing inside the box is moved.
   - Same branch, draft PR, privacy scan, merge when checks pass.

5. **Verify.**
   - Re-run the security advisors on both projects. Record what is closed and what is still open.
   - Check `app_table_unregistered` is empty in both.
   - Load each touched live Pages site (HTTP 200) and run a headless check on pages changed.
   - Test the database paths the apps use (role-switch tests, rolled back).

6. **Record.**
   - Write `01 Planning/clean_up_<date>.md` in plain words: what changed in each database and each repo, what was checked, which flags closed, what is still open, and what needs a go-ahead.
   - Update `04 AI/Supabase/` notes and `04 AI/lessons_pool.md` if something reusable came up.
   - Run the privacy scan before committing the report.

Manual items (Jimmy, in the dashboard)
- Architecture and Family: turn off "allow new users to sign up" (Authentication, then Email).
- Architecture and Family: turn on leaked-password protection.

Report
- Date; what was checked; changes made in each database; repos merged; registry rows added; flags closed and open; candidates waiting for a go-ahead; manual items still open.
