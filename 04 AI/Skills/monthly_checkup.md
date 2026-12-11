# Monthly checkup (plain words, one run a month)

Purpose
Once a month, look at every project in one go and write one report. Find what is out of date, what is a security or privacy flag, and what is worth turning into a skill. Change nothing in another repo without a go-ahead.

When to use
- The first working day of the month, or when Jimmy asks for a checkup.

Input
- Nothing. Work from the Index repo, the repo clones, and the live Supabase projects (read-only). GitHub checks use `gh api` (the GitHub MCP server may not connect).

Steps
1. **Status matches reality.** For each project, check its status line against its version file and its latest convo round. Note any that say "not applied" for tables that are live (check the live table list in `04 AI/Supabase/`).
2. **Database.** Compare each repo's SQL table names with the live table list in `04 AI/Supabase/` (Family and Architecture). List tables that are not live.
3. **Security advisors.** Run the advisor for each project. Read each flagged function. Mark it 🚩 SECURITY.
4. **Privacy.** Look for first names only, no ages, no school or location details, no client material. Mark anything in a public repo 🚩 PRIVACY. Do not change it yet.
5. **Skills.** For each project, ask: did this round teach something another project needs? If yes, add it to the skill candidates list, then to a working copy in `04 AI/Skills/` when Jimmy agrees.
6. **Lessons.** For each project, check its lessons log exists and has this month's entry. Repos without one get a short plain one (later).
7. **Vet list.** Add anything not critical to the vet list, with a date to revisit.
8. **Write the report** in `01 Planning/monthly_checkup_<date>.md`, plain words, and put a link on the home page ⚙️ panel only if Jimmy asks. If that file already exists for today, append a new section to it (a dated "Update" heading); do not overwrite it.
9. **Merge small changes** the same day (lesson 16 in the lessons pool), so Jimmy sees them on the Pages site.
10. **Lessons library.** Follow `04 AI/lessons_library/README.md`: read `bibliography.md`, pull new entries from each graduated repo that is Developing or Quiet, add them to the matching `vol-*.md` with an example and a source, and merge rules that repeat across repos. Then update `04 AI/lessons_library/book_lessons.md` (the book source; the page in `02 Refs/lessons_volume.html` is generated) (new Current lessons, Bibliography chapter counts). Propose status changes; apply them only after Jimmy approves. Run `node "04 AI/lessons_library/build.js"`. Check the book's home-page link. Report: new entries per volume, merges, lessons with no example yet, and the lesson count.

11. **Repo sizes (growth tracking).** Measure every repo linked from the home page, so the sizes can be compared across check-ups. Snapshot it as an interactive treemap.
    - Repo list: `04 AI/Skills/monthly_checkup/linked_repos.txt` (one Pages-link name per line; check it against `index.html` first and update it if repos were added or removed).
    - Get each repo: `git clone --depth 1 https://github.com/ShimmyCane/<name>` into the scratchpad. A private repo (`Proposal_Drafter` at the last run) needs `add_repo` with read access first, then a single clone. Note any repo that fails and carry on.
    - Measure: `python3 "04 AI/Skills/monthly_checkup/measure_repos.py" <clones_dir> "01 Planning" <YYYY-MM-DD> <repo_list>`. It writes `01 Planning/repo_sizes_<date>.json` and appends one row per repo to `01 Planning/repo_sizes_history.csv` (re-running a date replaces that date's rows).
    - Build the page: fill the JSON into `04 AI/Skills/monthly_checkup/treemap_template.html` at `__DATA__` (root object `{name, size, children: repos}`) and save it as `01 Planning/repo_sizes_<date>.html`. Open it headless, check for zero JavaScript errors and that the root tiles render, and zoom one repo.
    - Privacy: a private repo keeps its size and file count, but its folder names are removed (`children: []`, `private_detail_hidden: true`) because the Index repo is public.
    - Measure the working tree only, excluding `.git`. A shallow clone's `.git` does not show real history size, so the JSON keeps `git_bytes` for reference only and the CSV does not use it.
    - Report: total size, the top five repos with share, the biggest folders, and the change since the last snapshot. Flag, don't fix: large media folders, versioned folders such as `V1/` and `V2/` (CLAUDE.md asks for no copy folders unless Jimmy asks), and any repo that grew by more than 20% since last month.

Rules
- Flags are written literally: 🚩 SECURITY or 🚩 PRIVACY.
- A flag stays until Jimmy says it is done.
- Never put a real email, a key, or a child's details in the report.

Report
- The date, what was checked, the flags, the vet list, the status fixes made, the skill candidates, the lessons library changes (new entries, merges, changelog entry), and what is waiting for a go-ahead.
