---
name: review-notes-and-update
description: Read the feedback notes saved for Colores-Azules, turn them into project work (todo items, a new convo round), and mark notes done after a build. Use when asked to read notes, review feedback, or update notes for this project.
---

# Review notes and update (Colores-Azules)

The notes are the owner's feedback. This process reads them and never edits the app's code without asking.

## Input
- Project name: `Colores-Azules`.
- Optional: a status filter (`open` by default), or specific note ids.

## Actions
1. Read `schematic.md`, `todo.md` (if it exists) and the latest file in `convo/`. Read `ai/brief.md` for the table name and where notes are stored.
2. Read the notes from the live project with the Supabase tools (`execute_sql`; Family project `twvqvutrcobedvuhnzxq`). Never trust a copy in the repo. Pasted "Copy notes" JSON also works. If the tools are not connected, ask the owner to run the query and paste the rows.

   New projects use `gen_notes`:
   ```sql
   select identifier, project, sub_project, status, noted_at, item, version, description
   from public.gen_notes
   where status = 'open' and project = 'Colores-Azules'
   order by noted_at;
   ```
   Older apps keep their own tables. One row per note:
   ```sql
   select id, page, version, status, noted_at, text
   from public.<table>
   where status = 'open' and text not like 'Done- %'
   order by noted_at;
   ```
   Notes held as JSON on another row:
   ```sql
   select m.id as map_id, m.title, n->>'id' as note_id, n->>'status' as status,
          n->>'at' as at, n->>'text' as text
   from public.<table> m, jsonb_array_elements(m.notes) n
   where coalesce(n->>'status', 'open') = 'open'
     and n->>'text' not like 'Done- %'
   order by m.title, n->>'at';
   ```
3. Group the notes by item or screen. For each, say:
   - what it asks for, in one sentence;
   - whether it is already built (check `todo.md` and the code), a bug, a new feature or a design question;
   - any conflict with another note or a current rule, and any ambiguity, with the choice you would make.
4. Write the result into the project, without changing old files:
   - Add new items to `todo.md` under a dated heading. Mark built items done only if the code shows it.
   - Start a new convo file (`convo/convo vX.Y.md`) with the questions that need the owner's answer. Never compact or rewrite an old convo.
   - Update `ai/brief.md` with the round's status.
5. Report: how many notes were read, how many are built, how many need an answer, and the convo file to answer in.

## Marking notes done
- **After a build,** mark every note from that round done. The owner reopens any that are still a problem.
- **A review with no build** marks nothing.
- Update only the ids that were read, read the rows back, and say what was marked.
- Questions and unbuilt ideas stay in the convo, so a done mark loses nothing.
- `gen_notes`: set `status = 'done'` for those `identifier` values. No text prefix.
- Older tables: set `status` to `done` and prefix the text with `Done- ` (a note already prefixed is left as it is).

## Rules
- **Never delete notes.** Delete rows only if the owner asks in writing for those exact rows, and say it cannot be undone.
- **Keep the tester's words.** Never edit a note's id or time. The only text change is the `Done- ` prefix on the older tables.
- **Privacy:** convo files are public. Copy note text only as written, and leave out anything that looks personal. Never commit a local-storage export or note dump.
- No service-role keys, passwords or personal data in the repo. Browser code gets the publishable key only.
- If the table cannot be reached, say so and work from pasted rows. Do not guess at notes you have not seen.
- Say what was not tested (real finger, real device storage limits).
