---
name: review-notes-and-update
description: Read the feedback notes saved for this app, turn them into project work, and mark them done after a build.
---

# Review notes and update

The notes are the owner's feedback. This reads them and never edits the app's code without asking. Repo: `English-Class`. Database: the Family Supabase project `twvqvutrcobedvuhnzxq`.

## Input
A status filter (`open` by default), or specific note ids.

## Steps
1. Read `schematic.md`, the latest file in `convo/` and `ai/brief.md`.
2. Read the notes from the live project with the Supabase connector (`execute_sql`). Never trust a copy in the repo; pasted "Copy notes" JSON also works. If there is no connector, ask the owner to paste the rows.
   ```sql
   select identifier, project, sub_project, status, noted_at, item, version, description
   from public.gen_notes
   where status = 'open' and project in ('English Class', 'english-class')
   order by noted_at;
   ```
   Tickets left by other programs are a separate list: use `review-tickets`.
3. Group by item or screen. For each: what it asks, in one sentence; whether it is built, a bug, a new feature or a design question; any conflict or ambiguity, with the choice you would make.
4. Write the result without changing old files: add items to `todo.md` under a dated heading; start a new `convo/convo vX.Y.md` with the questions that need an answer (never rewrite an old round); update `ai/brief.md`.
5. Report how many notes were read, built, and need an answer.

## Marking notes done
- After a build, set `status = 'done'` for the ids read in that round, read the rows back, and say what was marked. The owner reopens any that are still a problem.
- A review with no build marks nothing.
- Questions and unbuilt ideas stay in the convo.
