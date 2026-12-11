# Start Project

Mechanical setup only. See `02 Refs/Workflow/new project workflow.md` for decisions.

When the user asks to initialize a project:

1. Extract the project name. If unclear, ask.
2. Create folder structure (if not already there):
   - `03 Projects/<PROJECT NAME>/`
   - `04 AI/<PROJECT NAME>/`
   - `03 Projects/<PROJECT NAME>/convo/`
2a. **Lessons check (before any design or build).** Read the lessons, in this order, so the context stays small:
   1. Read `04 AI/lessons_index/index.md` only. Pick the project track from the table. If the track is unclear, ask one multiple-choice question naming the tracks.
   2. Read the chapter files that track names, plus `ch-proc.md` and `ch-tool.md`, which always apply. Work from the one-line entries.
   3. Choose the lessons that fit this project. Use Current lessons. Use a Superseded or Archived lesson only when its tags match and its note still holds.
   4. Read the full text of each chosen lesson with `grep -A4 "^### <ID> " "04 AI/lessons_index/details.md"`. Do not open the whole file.
   5. Write the chosen lessons into `04 AI/<PROJECT NAME>/brief.md` under "Lessons to apply": the id, the title, and one line on how this project will apply it.
   6. Copy the same list into the schematic (step 4 below), so the design carries the rules. Each one becomes a requirement or a test in the first build, and `smoke-test` checks it before the build is called done.
   If the lessons index is missing, say so and continue without it. Do not invent lessons.
3. Create `03 Projects/<PROJECT NAME>/CLAUDE.md` (pointer). Template:
   ```
   # <PROJECT NAME>
   
   - **Schematic:** `schematic.md` (design and requirements)
   - **Convo:** `convo/` (Q&A rounds, never compacted)
   - **AI notes:** `04 AI/<PROJECT NAME>/` (Claude's working folder)
   ```
4. Create `03 Projects/<PROJECT NAME>/schematic.md` (empty scaffold):
   ```
   # <PROJECT NAME>
   
   Track: (will be filled in during planning)
   
   Purpose: (one sentence)
   
   Status: idea

   ## Lessons to apply
   (filled in from step 2a)
   ```
5. Create `03 Projects/<PROJECT NAME>/convo/convo v0.1.md` (empty, ready for Q&A).
6. Add a tile to `index.html` Nursery list (once there is a page that opens). Do this in the same change as the first build.
7. Database (when the project needs data beyond the device, usually at the planning step): follow `02 Refs/Workflow/database workflow.md`. Create `03 Projects/<PROJECT NAME>/database.json` from the format in that guide, with the project's table list and intents, and keep it up to date with every migration. Do not create it at project start unless the project already needs a database.

Rules:
- Do not create AI notes files; they live in `04 AI/` only when there is work to log.
- Do not add home page tile until the project has a runnable page.
- Do not infer project name; ask if unclear.
- Do not load the whole lessons file into context. Use the index and the chapter files, then grep for the chosen ids.