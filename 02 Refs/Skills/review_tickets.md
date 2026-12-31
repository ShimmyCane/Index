# Tickets (open, pull, triage, mark the outcome)

**Purpose:** tickets are ideas, fixes, questions and learnings that programs, apps, functions and AI sessions leave for a repo, to be considered later instead of done at once. This skill pulls one repo's open tickets, sorts them, lets Jimmy choose, and records what happened. It does not start any work by itself.

Source of truth for this skill. Graduated repos get a copy with the table and repo name filled in (see `02 Refs/Skills/graduate_project.md`, step 2).

---

## 1. Where tickets live

One table: `public.mc_repo_notes` in the Family Supabase project `twvqvutrcobedvuhnzxq`, read and written through the Supabase connector (`execute_sql`).

| Column | Meaning |
|---|---|
| `repo` | The repo's name, bare, for example `Index` or `Learning-Kangaroo`. A folder inside a repo: `Index/<folder>` |
| `kind` | `idea`, `fix`, `question` or `learning` |
| `title` | 1 to 160 characters, unique per repo |
| `body` | Up to 4000 characters |
| `ticket_url` | Optional link to a GitHub issue |
| `status` | `open` (not started), `taken` (chosen, in progress), `done`, `dropped` |
| `reply` | Up to 2000 characters: what the repo did, or why not |
| `created_at`, `updated_at` | Set by the writer. `updated_at` must be set on every update |

If the session has no Supabase connector, say so and stop. The person can connect it, or read the repo's GitHub issues.

**Only read this table's rows for the repo in question.** Do not read other `mc_` tables: they hold family profiles.

## 2. Pull

1. Find the repo name: the last part of `git remote get-url origin`, without `.git`. Inside Index, use `Index` and also `Index/<project folder>`. Use a name only if it matches `^[A-Za-z0-9._ /-]+$`.
2. Run:

```sql
select id, kind, title, body, ticket_url, status, created_at
from public.mc_repo_notes
where lower(repo) = lower('<NAME>') and status in ('open','taken')
order by (kind = 'fix') desc, created_at;
```

3. Show the list, fixes first, then the rest oldest first. Say how many are `open` and how many are `taken`.

## 3. Triage (no work yet)

For each ticket, in a short list:
- what it asks, in one sentence;
- whether it is already done (check the repo's plan, `todo.md` or schematic, and the code);
- any conflict with the repo's rules or with another ticket;
- the choice you would make, and why.

Say which tickets are out of date and suggest `dropped` with a reason. Ask which to take. If Jimmy already named them, take those only.

## 4. Record the outcome

Only for the ids that were read in this session. Never delete a ticket.

- **Taken** (Jimmy said to take it): set `status = 'taken'`. Leave `reply` empty or put "Taken: <what is planned>".
- **Done** (the change is built and committed, and the tests or checks that apply have run): set `status = 'done'` and a `reply` of one or two plain sentences saying what changed.
- **Dropped** (Jimmy agreed it will not be done): set `status = 'dropped'` and a `reply` with the reason.
- **Question** kind: answer in `reply` and set `done` only if Jimmy agrees the answer is enough. A question that needs a decision stays `open`.

```sql
update public.mc_repo_notes
set status = '<taken|done|dropped>', reply = '<reply, apostrophes doubled>', updated_at = now()
where id in ('<ID>', '<ID>');
```

Then read the rows back and say which ids changed and to what. Do not change `title`, `body` or `kind`. Those belong to the writer.

## 5. Open a ticket

**"Open a ticket" means a database ticket**: a row in `mc_repo_notes`, not a GitHub issue. Make a GitHub issue only when the person says "GitHub issue".

Open one when the person asks, or when a finding should wait for a decision rather than be fixed now. Opening does not start the work.

1. Name the repo (bare name, or `Index/<folder>`).
2. Check for an open ticket on the same thing: `select id, title, status from public.mc_repo_notes where lower(repo) = lower('<REPO>');`
3. Insert, doubling any apostrophe:

```sql
insert into public.mc_repo_notes (repo, kind, title, body, status)
values ('<REPO>', '<idea|fix|question|learning>', '<title, 1 to 160 characters>', '<body, up to 4000>', 'open');
```

4. Read the row back and tell the person the repo and title.

## Rules

- **Suggestions, not orders.** A ticket is what someone thought of. Compare it with the repo's own plan before acting.
- **No work without a yes.** Triage and recording do not change code. Only a "take it" from Jimmy starts work.
- **Never delete.** Never change a ticket's `title`, `body`, `kind` or `ticket_url`.
- **Privacy.** Most repos are public. A ticket body, a reply or a commit holds nothing about a particular person, no names, school, health or location, and nothing copied from the database except the work the ticket asks for. Check a reply before it is saved.
- **Secrets.** Never put a key, password or connection string in a ticket or reply.
- **Say what was not checked.** If the tests did not run, the reply says so.

## Lessons this comes from

- My Curiosities: the tutor has left 24 notes across 20 repos, all still open. Keeping them in one table lets them be read in order and not done all at once.
- `tutor_notes.md` (the same table, read-only) came first; this skill adds the triage and the outcome loop.
