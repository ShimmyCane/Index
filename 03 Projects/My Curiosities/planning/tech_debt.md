# Technical debt: which repos need care

Kept by the caretaker, re-ranked at each checkup. Started 2026-12-25 from a scan of 14 learning repos, the open tickets and the size snapshot of 2026-12-11. **The other repos were not scanned, so this order is provisional.**

## Top five now

Re-ranked 2026-12-31 from a scan of all 54 linked repos.

| # | Repo | Why it is worth the time | First step | Size of job |
|---|---|---|---|---|
| 1 | **Learning-Kangaroo** | 43 commits since 2026-12-11. Results carry no skill id; three README links lead nowhere | Work order of 2026-12-31 | medium |
| 2 | **Speech-Therapy** | The status line says there is no code; the app is at 3.1 | Work order of 2026-12-31 | minutes |
| 3 | **Learning-to-Draw** | 80 sheets, all retired or archived | Approve five sheets | small, yours |
| 4 | **Quick-Detail** | 171 commits, one open usability ticket with an intermittent bug | Take QD-UX-001 in that repo | medium |
| 5 | **Chinese-Character-Strokes** | Mixed-weeks review not done; `print/` is 122 MB | Decide whether printed sheets need to be on the live site | small |

**Test-Bank** follows Kangaroo: use the same skill ids. **Felix-Gear-Wars** is down to 572 MB.

## Across all repos

- **Tickets do not reach the repos.** None of the 14 scanned repos carries a skill that reads them. The skill is ready in `04 AI/Skills/repo_kit/`; each repo gets it with its first ticket session.
- **Make-3D** keeps `V1/` and `V2/` (58 MB). Waiting for a decision since 2026-12-11.

## How repos are ranked

Used often × what is wrong × how cheap it is to fix. **We cannot measure "used often" yet.** Visit counts stay on each device, so commits stand in for use, and they show where we worked, not what the family opens. Jimmy does not know either (2026-12-26). A count of visits on the home page, with no names, would answer it; not built, needs his yes.

## Log

| Date | Repo | What was found or paid off |
|---|---|---|
| 2026-12-25 | all | List started |
| 2026-12-28 | Felix-Gear-Wars | Paid off: old narration removed, 164 MB less, and new recordings now replace old ones |
| 2026-12-28 | Family-Habits | Paid off: public wording fix; first trial of a caretaker session |
| 2026-12-28 | Mind-Palace | Five research notes and a list of 40 next ideas with a top ten, in its pull request 5. Found on the way: the Mansion's topic-closeness table covers 13 of its 25 topics, and the session reports one Mansion test that also fails on `main` |
| 2026-12-31 | all | Full scan of 54 repos. Status lines are stale in most; five work orders opened |
