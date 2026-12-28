# Technical debt: which repos need care

Kept by the caretaker, re-ranked at each checkup. Started 2026-12-25 from a scan of 14 learning repos, the open tickets and the size snapshot of 2026-12-11. **The other repos were not scanned, so this order is provisional.**

## Top five now

| # | Repo | Why it is worth the time | First step | Size of job |
|---|---|---|---|---|
| 1 | **Learning-Kangaroo** | Busiest of the 14 (34 commits since 2026-12-11). Results carry no skill id, so nothing can be brought back later. The README links to two removed pages | Skill id on each question, then the README | medium |
| 2 | **Test-Bank** | The same gap: results are not kept by topic. Best done with Kangaroo, using one format | Agree the format with number 1 | medium |
| 3 | **Learning-to-Draw** | 32 commits, 80 sheets, all in the archive, so the public wall is empty. This one needs a choice, not code | Approve five sheets | small, yours |
| 4 | **Felix-Gear-Wars** | 609 MB after the old narration was removed on 2026-12-28 (it was 773 MB; GitHub Pages sites have a 1 GB limit). Campaign 4 planning maps are 94 MB of what is left | Ask whether the planning maps need to be on the live site | small |
| 5 | **Speech-Therapy** | The label says "No code yet" for a working app | Correct the status line | minutes |

**Quick wins:** Growth (two dead links), and the small wording fixes filed on 2026-12-25 in the ticket table.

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
| 2026-12-28 | Mind-Palace | Five research notes and a list of 40 next ideas with a top ten, in draft pull request 5, waiting for Jimmy. Found on the way: the Mansion's topic-closeness table covers 13 of its 25 topics, and the session reports one Mansion test that also fails on `main` |
