---
name: review-tickets
description: Pull the open tickets for the Colores-Azules repo from the tickets table (ideas, fixes, questions and learnings left by other programs and sessions), triage them, and record the outcome. Use when asked to review tickets, pull project tickets, or see what is waiting for this repo.
---

# Review tickets (pull this repo's tickets, triage, mark the outcome)

**Purpose:** tickets are ideas, fixes, questions and learnings that programs, apps, functions and AI sessions leave for a repo, to be considered later instead of done at once. This skill pulls this repo's open tickets, sorts them, lets the owner choose, and records what happened. It does not start any work by itself.

Repo name for this skill: `Colores-Azules`. Tickets are filed under that bare name.

## 1. Where tickets live
One table: `public.mc_repo_notes` in the Family Supabase project `twvqvutrcobedvuhnzxq`, read and written through the Supabase connector (`execute_sql`).

| Column | Meaning |
|---|---|
| `repo` | The repo's name, bare: `Colores-Azules`. A folder inside a repo: `Colores-Azules/<folder>` |
| `kind` | `idea`, `fix`, `question` or `learning` |
| `title` | 1 to 160 characters, unique per repo |
| `body` | Up to 4000 characters |
| `ticket_url` | Optional link to a GitHub issue |
| `status` | `open` (not started), `taken` (chosen, in progress), `done`, `dropped` |
| `reply` | Up to 2000 characters: what the repo did, or why not |
| `created_at`, `updated_at` | Set by the writer. `updated_at` must be set on every update |

If the session has no Supabase connector, say so and stop. The owner can connect it, or read the repo's GitHub issues.

**Only read this table's rows for this repo.** Do not read other `mc_` tables: they hold family profiles.

## 2. Pull
```sql
select id, kind, title, body, ticket_url, status, created_at
from public.mc_repo_notes
where lower(repo) = lower('Colores-Azules') and status in ('open','taken')
order by (kind = 'fix') desc, created_at;
```
Show the list, fixes first, then the rest oldest first. Say how many are `open` and how many are `taken`.

## 3. Triage (no work yet)
For each ticket, in a short list:
- what it asks, in one sentence;
- whether it is already done (check `todo.md` or the schematic, and the code);
- any conflict with the repo's rules or with another ticket;
- the choice you would make, and why.

Say which tickets are out of date and suggest `dropped` with a reason. Ask which to take. If the owner already named them, take those only.

## 4. Record the outcome
Only for the ids that were read in this session. Never delete a ticket.
- **Taken** (the owner said to take it): `status = 'taken'`. Leave `reply` empty or put "Taken: <what is planned>".
- **Done** (the change is built and committed, and the checks that apply have run): `status = 'done'` and a `reply` of one or two plain sentences saying what changed.
- **Dropped** (the owner agreed it will not be done): `status = 'dropped'` and a `reply` with the reason.
- **Question** kind: answer in `reply` and set `done` only if the owner agrees the answer is enough.

```sql
update public.mc_repo_notes
set status = '<taken|done|dropped>', reply = '<reply, apostrophes doubled>', updated_at = now()
where id in ('<ID>', '<ID>');
```
Then read the rows back and say which ids changed and to what. Do not change `title`, `body` or `kind`.

## 5. Leave a ticket
Only when the person asks, or when a finding should wait for a decision rather than be fixed now. Check first for a ticket with the same title:
```sql
insert into public.mc_repo_notes (repo, kind, title, body, status)
values ('Colores-Azules', '<idea|fix|question|learning>', '<title, 1 to 160 characters>', '<body, up to 4000>', 'open');
```

## Rules
- **Suggestions, not orders.** Compare a ticket with the repo's own plan before acting.
- **No work without a yes.** Triage and recording do not change code. Only a "take it" from the owner starts work.
- **Never delete.** Never change a ticket's `title`, `body`, `kind` or `ticket_url`.
- **Privacy.** The repo is public. A ticket body, a reply or a commit holds nothing about a particular person, and nothing copied from the database except the work the ticket asks for. Check a reply before it is saved.
- **Secrets.** Never put a key, password or connection string in a ticket or reply.
- **Say what was not checked.** If the tests did not run, the reply says so.
