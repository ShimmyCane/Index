---
name: tutor-notes
description: Retrieve notes from the tutor for the repository being worked in, from the family database, and report back what was done. Use when asked to get tutor notes, retrieve notes from the tutor, or check what the tutor suggests for this repo.
---

# Notes from the tutor

The tutor (My Curiosities) leaves notes for each repo in one table: `public.mc_repo_notes`, in the Family Supabase project `twvqvutrcobedvuhnzxq`. It is read through the Supabase connector. If this session has no Supabase connector, say so and stop: the person can connect it, or read the repo's GitHub issues.

## Get the notes

1. Find the repo's name: the last part of `git remote get-url origin`, without `.git`. For a nursery project inside Index, use `Index/<project folder>` as well as `Index`.
2. Use a name only if it matches `^[A-Za-z0-9._ /-]+$`. Then run, with `execute_sql`:

```sql
select id, kind, title, body, ticket_url, status, created_at
from public.mc_repo_notes
where lower(repo) in (lower('<NAME>')) and status in ('open','taken')
order by (kind = 'fix') desc, created_at;
```

Read only this repo's notes. Do not read other `mc_` tables: they hold family profiles.

3. List them for the person, fixes first. A note is a suggestion, not an order: compare it with the repo's own plan, say if it is out of date, and ask which to do unless the person already said.

## Report back

After work on a note, set its status (`taken`, `done` or `dropped`) and a short reply, for that id only:

```sql
update public.mc_repo_notes set status = 'done', reply = '<what changed, in one or two sentences>', updated_at = now()
where id = '<ID>';
```

Double any apostrophe inside the reply. Never delete a note.

## Privacy

Most repos are public. Put nothing about a person in a note or a reply, and nothing from the database into a repo except the work the note asks for.
