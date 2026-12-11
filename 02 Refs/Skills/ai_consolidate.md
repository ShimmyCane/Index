There are a bunch of files inside 04 AI folder. start with 04 ai_schematic.md.

Purpose of this skill/ action is for you to take a beat and consolidate your knowledge, log changes, archive old facts, and condense information.

## Consolidation workflow

1. Start with `04 AI/04 ai_schematic.md` to understand the existing AI notes and project organization. Inspect the active project's schematic, README, current implementation, and relevant lessons before writing a handoff.
2. Treat the project's current schematic/brief and verified implementation as the source of truth. Preserve conversation notes as historical records rather than deleting useful decisions.
3. When a later decision or implementation supersedes an earlier one, mark the earlier statement as historical/superseded and link or point to the current source of truth. Keep unresolved items distinct from decisions already made.
4. Update `04 AI/<Project Name>/brief.md`. Record verified current behavior, important architecture and data boundaries, latest validation evidence, known limitations, and actionable next steps. Label anything unverified; do not promote assumptions into facts.
5. Add project-specific implementation lessons to `04 AI/<Project Name>/lessons.md`. Only add global user preferences to `04 AI/Personal Preferences/`; place tool-specific lessons in `04 AI/Tools/`. Promote patterns that are reusable across projects to `04 AI/patterns.md`.
6. Update `04 AI/04 ai_schematic.md` when adding or moving AI reference files, and update `04 AI/ai_task_tracker.md` when the consolidation completes or changes tracked work. Step 9 covers the lessons library.
7. Keep consolidation concise and avoid duplicating full project documentation. Do not delete or archive source notes unless the user requests it; make supersession clear in place.
8. Sort through your loose files and compact them as you see fit.

9. **Lessons library (added 2026-12-11).** The lessons book is built from `04 AI/lessons_library/`. When this consolidation records a lesson that other projects should read:
   - Put it in `04 AI/lessons_pool.md` first (step 5 and the existing rule).
   - If future projects should see it in the book, add a block to `04 AI/lessons_library/book_lessons.md`: id, chapter, status, date, tags, source, and the lesson text. Add a graphic (an SVG in `graphics/`) only if the lesson is about a sequence, flow, layout, choice or number, and it helps the reader.
   - If it is a detailed rule with its why and its source, add it to the matching `vol-*.md` file. Merge it with any existing rule that says the same thing.
   - Mark a lesson superseded in the book only when the replacement is named in its note.
   - Run `node "04 AI/lessons_library/build.js"`. It regenerates the index for `/start-project` and the page in `02 Refs/lessons_volume.html`. Do not edit those outputs by hand.
   - Add an entry to `04 AI/lessons_library/CHANGELOG.md` saying what changed, even when the change is small.
   - Do not add project names, people, schools, places or family details to the library. Use role keys or "the family".

Action - run other skills
summarize_code
(update_lessons_learned is deprecated; step 5 covers it)