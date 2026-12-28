---
name: review-tickets
description: Pull the open tickets for Critical-Chinese-Reader from the tickets table (ideas, fixes, questions and learnings left by other programs, apps and sessions), triage them, and record the outcome. Use when asked to review tickets, pull project tickets, or see what is waiting for this repo.
---

# Review tickets (Critical-Chinese-Reader)

Tickets are ideas, fixes, questions and learnings that other programs, apps and sessions leave for this repo to consider later. This skill pulls them, triages them, and records the outcome. It does not start work by itself.

## Where they live
One table: `public.mc_repo_notes` in the Family Supabase project `twvqvutrcobedvuhnzxq`, read and written through the Supabase connector. Columns: `repo`, `kind` (idea, fix, question, learning), `title` (unique per repo), `body`, `ticket_url`, `status` (open, taken, done, dropped), `reply`, `created_at`, `updated_at`. Read only this repo's rows. Do not read other `mc_` tables: they hold family profiles.

If there is no Supabase connector, say so and stop.

## 1. Pull
```sql
select id, kind, title, body, ticket_url, status, created_at
from public.mc_repo_notes
where lower(repo) = lower('Critical-Chinese-Reader') and status in ('open','taken')
order by (kind = 'fix') desc, created_at;
```

Show fixes first, then the rest oldest first. Say how many are open and how many are taken.

## 2. Triage (no work yet)
For each ticket: what it asks, in one sentence; whether it is already done (check the schematic and the code); any conflict with the repo's rules or another ticket; the choice you would make. Suggest `dropped` with a reason for any that are out of date. Ask which to take.

## 3. Record the outcome
Only for the ids read in this session. Never delete a ticket, and never change its title, body, kind or URL.
- Taken, after a yes: `status = 'taken'`.
- Done, after the change is built and committed and the checks have run: `status = 'done'` and a reply of one or two plain sentences.
- Dropped, after a yes: `status = 'dropped'` and a reply with the reason.

```sql
update public.mc_repo_notes
set status = '<taken|done|dropped>', reply = '<reply, apostrophes doubled>', updated_at = now()
where id in ('<ID>');
```

Read the rows back and say which changed.

## Rules
- A ticket is a suggestion. Compare it with the plan before acting. No work without a yes.
- Public repo: a ticket, reply or commit holds nothing about a particular person, no essay text, and no secrets.
- Say what was not checked.
