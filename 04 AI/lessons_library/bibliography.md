# Bibliography: repos that graduated and kept going

Chapter 2 of the lessons book. Each row is a graduated repo that still has lesson notes of its own. The monthly checkup reads these and compiles them into the advanced volumes (`vol-*.md`). Dates are the last commit seen on 2026-12-11.

"Developing" means a commit in December 2026, after graduation. "Quiet" means the last commit was in November or earlier.

| Repo (ShimmyCane) | Graduated | Last commit | Lesson files | Status | Used in |
|---|---|---|---|---|---|
| Felix-Gear-Wars | 2026-11-24 | 2026-12-06 | `planning/lessons-learned.md`; `lore/books/book-1-…/planning/lessons-learned.md`; `…book-2-…`; `…book-4-…` | Developing (four files, the richest story notes) | vol-3, vol-4 |
| Paper-Airplanes-x-A-10-Warthog | 2026-11-24 | 2026-12-07 | `04 AI/lessons.md` (`v2/04 AI/lessons.md` repeats its first part) | Developing (rounds 1 to 27) | vol-1, vol-4 |
| Generate-Clouds | 2026-11-24 | 2026-12-11 | `research/lessons.md`; `research/rainbow/07 lessons.md` | Developing (the physics-checking method) | vol-1 |
| Voice | before the skill (PR #156) | 2026-12-01 | `notes/lessons.md` | Developing (24 numbered lessons) | vol-3, vol-4 |
| Make-3D | before the skill (commit 6733b4e) | 2026-11-17 | `04 AI/lessons.md`; `04 AI/model_iteration_lessons.md`; `04 AI/scene_craft_lessons.md` | Quiet (the largest file, about 37 KB) | vol-2 |
| Fishes | before the skill (commit 0a26aef) | 2026-11-21 | `04 AI/lessons.md` | Quiet (balance and test rules) | vol-1, vol-4 |
| Felix-Maze | before the skill (commit 0a26aef) | 2026-11-09 | `04 AI/lessons.md` | Quiet (generated puzzles, checked by pixels) | vol-1, vol-4 |
| Expansion-Wars | before the skill (commit 0a26aef) | 2026-11-09 | `04 AI/lessons.md` (four lines) | Quiet | vol-1 |
| Growth (with Paper Again) | before the skill (commit 6733b4e) | 2026-11-03 | `04 AI/lessons.md`; `Paper Again/04 AI/lessons.md` | Quiet (planning pages, simulation models) | vol-2, vol-3 |
| Adventure | 2026-11-10 | not cloned | No lesson file in the repo. Lessons are in the Index notes `04 AI/Graduated/Adventure/lessons.md` and `story_lessons.md` | Active as a family game. The creative lessons skill was deprecated and pointed here, but the skill is not in this repo | vol-3 |
| Critique-Detail | 2026-11-24 | 2026-11-18 | `library/lessons_learned.json` | Sample data only. Its four entries are marked synthetic, so they are not used | none |

## Repos with no lesson file

These have no lesson notes in their repos. Their lessons, where they exist, are in the nursery notes or the pool, so they are not in the advanced volumes:

Increment-Viewer (commit 2026-12-10), Felix-Stickers (2026-12-03), Felix-Continents (2026-11-25), Make-3D-x-Construct (2026-11-25), Mind-Palace (2026-11-25), QC-keynotes (2026-11-25), Bar-Glide (2026-11-21), Chinese-Character-Sudoku (2026-11-12), Chinese-Character-Strokes (2026-11-18), What-to-Cook (2026-11-23), Better-Parenting (2026-11-18), Our-Family-Compass (2026-11-18), Rhythm-Sticks (2026-11-21).

Added 2026-12-31, lesson files found by the checkup (dates not yet recorded): Athena-s-Piano-Companion (`sing/ai/lessons.md`), Drawing-on-Vellum (`ai/lessons.md`), Learning-to-Draw (`04 AI/lessons.md`).

Added 2027-01-01: Athena-s-world (`ai/lessons.md`).

## How the checkup uses this list

1. For each row marked Developing or Quiet, check the lesson files for entries added since the last checkup. The date of the last checkup is in the previous report in `01 Planning/`.
2. Add new entries to the matching volume, with the source as `repo:file#number`.
3. If a repo is Developing and has no lesson file, flag it in the report rather than writing one into its repo.
4. Read each repo's lesson files from a shallow clone, through read access. Do not push to these repos.

## How to credit

When a project uses a rule or a lesson from this book, credit where it came from. Each research project keeps its own references list, and each entry follows this form:

- The repo and the file, as in the table above, for example `Felix-Gear-Wars: planning/lessons-learned.md (2026-11)`.
- A byline line for the project's references: `Built with lessons from ShimmyCane/<repo>, <file>, as recorded in the lessons book (<date>).`
- Credit people by role where they helped, for example "the family", not by name.

Keep a credit even when the lesson was only checked against this book, not copied.
