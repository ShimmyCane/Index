---
name: review-notes-and-update
description: Read the notes for improvement that people left in Critical Chinese Reader, turn them into work (a new convo round, changes to the schematic), and mark notes done after a build. Use when asked to read notes, review feedback, or update notes for this app.
---

# Review notes and update (Critical Chinese Reader)

The notes are the owner's feedback. Read them and plan the work; never change the app without a yes.

## 1. Read
Read `schematic.md`, `ai/brief.md` and the latest file in `convo/`. Then read the open notes from the Family Supabase project (`twvqvutrcobedvuhnzxq`) with `execute_sql`. Never trust a copy in the repo:

```sql
select identifier, sub_project, status, noted_at, item, version, description
from public.gen_notes
where status = 'open' and project = 'Critical Chinese Reader'
order by noted_at;
```

Voice notes are in `ccr_voice_notes`. Read their words only when the owner asks, and never print or commit them.

If the database cannot be reached, ask the owner to paste the text of each note from the ⚙️ panel.

## 2. Group and plan
Group the notes by screen (`sub_project`). For each note say: what it asks for, in one sentence; whether it is already built (check the schematic and the code); whether it is a bug, a new feature or a design question; and the choice you would make.

## 3. Write the result
- Start a new convo file (`convo/convo vX.Y.md`) with the questions that need an answer. Never rewrite an old convo.
- Update `ai/brief.md` with the round's status.

## 4. Mark done (after a build only)
After a build, mark every note from that round done. The owner reopens any that are still a problem. Update only the identifiers that were read, read the rows back, and say which were marked:

```sql
update public.gen_notes set status = 'done' where identifier in ('<ID>', '<ID>') and project = 'Critical Chinese Reader';
```

A review with no build marks nothing.

## Rules
- Never delete notes. Never change a note's identifier or time, or its text.
- Keep the writer's words. Copy note text only as written, and leave out anything personal.
- Public repo: nothing about a particular person, and no essay text, goes into a convo file or a commit.
- Say what was not tested (a real iPad, a real Chinese voice).
