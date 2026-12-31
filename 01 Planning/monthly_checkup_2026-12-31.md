# Monthly checkup (2026-12-31)

Third run, the first since the rebuild. Run by the tutor as caretaker. Steps: `04 AI/Skills/monthly_checkup.md`. Compare with `monthly_checkup_2026-12-11.md`. No file in another repo was changed.

## In three sentences
Sign-up is now closed in both databases and the two larger access flags from last time are fixed. What matters now is personal details in a few public files, and status lines that no longer match their apps. Next: run the privacy work orders, then Learning-Kangaroo's.

## Decided 2026-12-31
Jimmy said yes to all five. Work orders run with one agent per repo, each ending in a draft pull request. Leaked-password protection is a dashboard step and stays with Jimmy.

## Decisions for you

| # | Decision | Recommendation |
|---|---|---|
| 1 | Which work orders run | The three privacy orders and Learning-Kangaroo. All four are small. |
| 2 | Leaked-password protection, off in both databases (third run) | Turn it on in the dashboard. Supabase may offer it on paid plans only; if so, drop the item. |
| 3 | Status lines go stale in most repos | Add "update the status line" to the ticket skill in `04 AI/Skills/repo_kit/`, so each session fixes its own. Drop the old batch of status fixes. |
| 4 | Colores Azules is in two places: its own repo is live and ahead, the nursery copy is still here | Remove the nursery copy (graduation step 9). |
| 5 | Make-3D keeps `V1/` and `V2/` (58 MB) | Remove them. Git keeps the history. |

## 🚩 Flags
**Still open**
- 🚩 PRIVACY: the scan found personal details in public files in three repos. Files and lines are in the ticket table, not here.
- 🚩 PRIVACY: ticket-table items from 2026-12-25 are still open in several repos.
- 🚩 SECURITY, both databases: leaked-password protection is off.
- 🚩 SECURITY, Increment-Viewer: a review can be hidden without signing in, and anyone can add rows (ticket open).

**New**
- 🚩 SECURITY, one repo: an access question, in its work order.
- 🚩 SECURITY, Architecture: 13 access rules compare an email address instead of using `public.platform_is_owner()`. Low risk while sign-up is closed.

**Closed, checked today**
- Open sign-up: off for Family and Architecture.
- Allowance withdrawal: the function now refuses anyone but an owner or parent; the roles table is live.
- Anonymous visitors can no longer call any privileged function in Family.
- Shimmy Specs project functions all check the session token (read in the function bodies; not tried from outside).
- The access request table is live.

**Database tables without a registry row:** 8 in Family, 45 in Architecture.

## Top five repos that need care

| Repo | Why |
|---|---|
| Learning-Kangaroo | Results carry no skill id, and three README links lead nowhere. 43 commits, so it is busy. |
| Speech-Therapy | The status line says there is no code; the app is at 3.1. |
| Learning-to-Draw | 80 sheets, all retired or archived, so there is nothing to show. It needs your choice of five, not code. |
| Quick-Detail | 171 commits; one open usability ticket with an intermittent bug. |
| Chinese-Character-Strokes | The mixed-weeks review ticket is not done, and `print/` is now 122 MB of the repo. |

**Also stale:** status lines in Felix-Gear-Wars, Drawing-on-Vellum, Athena's Piano Companion, Mind-Palace, Generate-Clouds, Expansion-Wars, Fishes, Shimmy-Splat-Scan, Better-Parenting and Felix-Continents. Felix-Maze's front page has three links to folders that have gone.

## Work orders
Five are open in the ticket table, titled `Work order 2026-12-31`. None has been started. Learning-Kangaroo and Speech-Therapy are two; the other three are the privacy orders. To start one by hand, paste:

> Read this repo's open tickets in `public.mc_repo_notes` (Family Supabase project `twvqvutrcobedvuhnzxq`, `repo = '<NAME>'`), start with the work order, and report back on the row.

## Repo sizes
54 repos, 1,367 MB (1,258 MB at the last snapshot). Map: `repo_sizes_2026-12-31.html`.

| Repo | MB | Share |
|---|---|---|
| Felix-Gear-Wars | 572 | 42% |
| Make-3D | 170 | 12% |
| Chinese-Character-Strokes | 130 | 9% |
| Coins | 118 | 9% |
| Learning-to-Draw | 90 | 7% |

Grew by more than 20%: Chinese-Character-Strokes (0.2 to 130), Learning-to-Draw (0.3 to 90), Coins (89 to 118), Learning-Kangaroo (3 to 23), Felix-Stickers (26 to 32), and several small repos. Test-Bank shrank from 91 to 3.

## Closed since last time
- Tickets: 16 marked done since 2026-12-11 (11 of them in Drawing-on-Vellum). 1 dropped.
- Still open: 30 older than today, the oldest from 2026-12-22. Plus today's 5 work orders.
- Items: sign-up, withdrawal access, anonymous helper access, request table, repo clones now scanned.

## Ideas and territories
1. One shared list of skill ids for Learning-Kangaroo and Test-Bank.
2. Sheets on paper: ten sheets with "again or enough?" before making more.
3. A count of home-page visits with no names, so repos can be ranked by use.

## Lessons
Added T15, T16 and W25 to the lessons library and rebuilt the book.

## Not checked
- Nothing was run on an iPad, a printer or a phone.
- Test suites were run in only a few repos, by the readers, in copies.
- Repos with no commits since 2026-12-11 and fewer than 3 points were counted by the script only.
- Git history was not searched for old copies of personal details.
- The security advisor was read; database rules were not tried as an outside visitor.
