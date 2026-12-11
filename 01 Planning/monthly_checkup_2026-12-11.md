# Monthly checkup (2026-12-11)

This is the second run. The steps are in `04 AI/Skills/monthly_checkup.md`. Plain words, so anyone can follow it. Nothing in another repo was changed. Compare with `monthly_checkup_2026-11-23.md`.

## What was checked
- Live Supabase tables and security advisors for **Family** and **Architecture** (read-only).
- Repo SQL table names (`CREATE TABLE`) in `03 Projects` and `04 AI`, compared with the live lists.
- Status lines in the nursery schematics, the lessons logs, and a keyword privacy scan of the nursery files.
- **Not checked this run:** the linked repo clones (not in this container), so the status-fix and per-repo privacy items below are still open from last month. The dashboard-only settings (sign-up, leaked-password protection) cannot be read from here, so they are marked "not confirmed".

## 🚩 Flags

Still open from 2026-11-23:
1. 🚩 SECURITY, Architecture: open sign-up. Not confirmed (dashboard setting). The request table is **not** in the live Architecture tables (`access_requests` is in the repo SQL only), so the request list has not been pasted.
2. 🚩 SECURITY, Family: `approve_allowance_withdrawal` is still callable by any signed-in account (advisor confirms it). Fix in `04 AI/Supabase/access/family_001_roles.sql`. The live table `family_user_roles` is also still not applied.
3. 🚩 SECURITY, Architecture and Family: leaked-password protection is still off (advisors confirm for both).
4. 🚩 SECURITY, Shimmy Specs (Architecture): the `ss_*` functions (`ss_sign_in`, `ss_sign_out`, `ss_list_projects`, `ss_load_project`, `ss_save_project`, `ss_delete_project`) are still callable without an account (advisor confirms for `anon` and `authenticated`). Tables have RLS and no policies, so the functions are the only way in. Each must refuse a bad token. Not tested yet.
5. 🚩 PRIVACY items 5 to 9 (speech-therapy, learning-kangaroo, map-photos, proposal_drafter, adventure): these are in linked repos. Not checked this run. Still open.

New this run:
6. 🚩 SECURITY, Family (Massage Map helpers): `mm_is_family()`, `mm_is_member(text)` and `mm_member_person()` are `SECURITY DEFINER` and callable by `anon` and by signed-in accounts through the API. Check what they return. Fix: revoke `EXECUTE` from `anon` (and `authenticated` if not needed), or make them `SECURITY INVOKER`.
7. 🚩 SECURITY, Family (Listen to Dad helpers): `listen_is_member()` and `listen_my_member()` are `SECURITY DEFINER` and callable by any signed-in account. Lower risk, same fix.
8. 🚩 SECURITY, Architecture (Platform owner): `platform_is_owner()` is callable by `anon` (was in the vet list; the advisor now shows it as a `SECURITY DEFINER` function callable without sign-in). Low risk, but it is on the flag list because the advisor reports it. Revoke `anon` execute.

## Database (step 2)
- Repo SQL tables that are **not live**:
  - `family_user_roles` (Family). Waiting on the roles fix (flag 2).
  - `access_requests` (Architecture). Waiting on the request table go-ahead (flag 1).
- Last month's list (Felix Maze, Growth, Moment, Family Habits) could not be fully re-checked: some of their tables are live (for example `fmz_flags` in Family). Check those against their repos next time.

## Vet list (not critical; revisit)
- `storytime_ai_key` (Family): RLS on, no policies. Right for a secret, but confirm no grant exposes it.
- `platform_owners` and the `ss_*` tables (Architecture): RLS on, no policies. Expected, because access is through functions. Check when flag 4 is fixed.
- Family and Architecture: the repo allowance SQL does not match the live Family tables. Decide which is current.
- Make 3D: 844 files in the repo (last run). Check for generated or vendored data.
- `makescan_notes` (Architecture): anyone with the page can write; nobody can read through the API. Fine as a notes box; confirm it is intended.
- Monthly re-run scheduling: still not set up. Run by hand until it is.

## Status fixes (step 1)
Not checked this run (repos not in the container). The five from last month are still waiting for a go-ahead, one batch at a time:
- What to Cook, Better Parenting, Our Family Compass, Make 3D, Speech Therapy.

Nursery statuses checked against their schematics:
- Cheetah Simulator: 0.5.0 (2026-11-29). Matches `CLAUDE.md`.
- Future Architect: MVP 0.2 (2026-11-29). Its framework `convo/convo v0.5.md` is still listed as open.
- Listen to Dad, Drafting, Colores Azules, Massage Map, Salmon Leap, Shimmy Specs: status lines present. No mismatch found from the files here.

## Skill candidates (step 5)
- **Revoke anonymous execute on helper functions by default.** Three of this run's flags (Massage Map and Listen to Dad helpers, and `platform_is_owner`) are the same pattern. Candidate for `supabase_project` or `supabase_setup`. Waiting for Jimmy's go-ahead before adding to `04 AI/Skills/`.
- Earlier candidates still waiting: plain repo summary template; access requests (already promoted); pages check after merge (already promoted).

## Lessons logs (step 6)
- No lessons log yet: Colores Azules, Future Architect.
- No December entry yet: Cheetah Simulator, Massage Map, Salmon Leap, Shimmy Specs.
- Drafting, Listen to Dad, Index: December entry present.
- Linked repos: plan from last month still stands (add a short `lessons.md` when each repo is next updated).

## Merges (step 9)
- This report and the vet list are Index files. They are **not committed**. Waiting for Jimmy's go-ahead to commit and merge, so the Pages site shows them.
- No repo changes were made.

## Waiting for Jimmy
1. Turn off open sign-up (Architecture, then Family) and leaked-password protection (both). Dashboard steps in `04 AI/Supabase/access/README.md`.
2. Go-ahead to paste the Architecture request table (after step 1).
3. Re-run the Family roles test (last month's live run timed out), then go-ahead to paste it. This also fixes the withdrawal flag.
4. Go-ahead to revoke `anon` and `authenticated` execute on the helper functions (flags 6 to 8), and to check the Shimmy Specs token checks (flag 4).
5. Decide the 🚩 PRIVACY items in the public repos (flag 5).
6. Go-ahead for the first batch of repo status fixes.
7. Go-ahead to commit and merge this report and the vet list.

## Update: repo sizes and skill fixes (same day)

### Fixes made to the monthly checkup skill
- **Same-day reports:** a second run on the same day now appends a dated "Update" section instead of overwriting the report (`04 AI/Skills/monthly_checkup.md`, step 8).
- **Folder map:** `01 Planning/` added to the root `CLAUDE.md` folder map.
- **Live tables:** steps 1 and 2 now point at `04 AI/Supabase/` for the live table list.
- **GitHub checks:** the skill now says to use `gh api` (the GitHub MCP server failed to connect this session).
- **Repo sizes:** new step 11 (below). Its tools live in `04 AI/Skills/monthly_checkup/` so the next run does not depend on scratch files.

### Repo sizes: baseline snapshot
- **Files:** `01 Planning/repo_sizes_2026-12-11.html` (interactive treemap: click a repo to open it, use the buttons to go back), `01 Planning/repo_sizes_2026-12-11.json` (full data), `01 Planning/repo_sizes_history.csv` (one row per repo per check-up, for tracking growth).
- **Measured:** 48 repos linked from the home page, all cloned (47 public, 1 private). Working tree only, `.git` excluded. MB here means 1,048,576 bytes.
- **Total:** 1,258 MB.
- **Top five:**

| Repo | Size | Share | Files |
|---|---|---|---|
| Felix-Gear-Wars | 679 MB | 54% | 13,109 |
| Make-3D | 170 MB | 13% | 844 |
| Test-Bank | 91 MB | 7.2% | 83 |
| Coins | 88 MB | 7.0% | 130 |
| Detail-Library | 39 MB | 3.1% | 248 |

- **Biggest folders:** Felix-Gear-Wars/`audio` 433 MB, `planning` 114 MB, `assets` 82 MB. Make-3D/`models` 60 MB, `js` 36 MB, `V2` 30 MB, `V1` 28 MB. Test-Bank/`CASp` 91 MB. Coins/`Archive` 60 MB.
- **Change since last snapshot:** none. This is the first snapshot, so it is the baseline for growth.

### Flags (flag, do not fix)
- 🚩 **Size:** Felix-Gear-Wars is about half of all linked repos, mostly audio (433 MB). Its `.git` is 379 MB even in a shallow clone, so the real history may be much larger. A full history check is needed before the next run.
- 🚩 **Versions:** Make-3D has `V1/` and `V2/` folders (58 MB together). CLAUDE.md says no copy folders unless Jimmy asks. Waiting for Jimmy's go-ahead to remove or archive them.
- 🚩 **Privacy:** Proposal_Drafter is private. Its folder names are hidden in the snapshot (size and file count only), because the Index repo is public.

### Notes
- The earlier "not checked this run (repos not in the container)" list is now out of date. The clones exist, so the next full run can check those repos.
- The snapshot is uncommitted. It needs `privacy_scan.sh --staged` before any commit.

### Waiting for Jimmy (added)
8. Go-ahead to commit and merge the skill changes, the CLAUDE.md row, the tools in `04 AI/Skills/monthly_checkup/`, and the repo size snapshot.
9. Decide on Make-3D `V1/` and `V2/`.
10. Go-ahead for a full-history check on Felix-Gear-Wars.
