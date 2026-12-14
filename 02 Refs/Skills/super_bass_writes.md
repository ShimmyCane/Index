# super_bass_writes: ask once per session, ask again for every delete or drop

Gates writes to the Super Bass Supabase table(s). Reads are free. A write needs one yes per session. Any delete, drop or truncate needs its own yes, every time, for that exact statement.

## Step 0: find the target

- Take the project and table names from the user's request or from the arguments.
- Look up the project with `list_projects` (Supabase tools). Currently the two linked projects are **Family** (`twvqvutrcobedvuhnzxq`) and **Architecture** (`xabgankckrcuhcgdolrg`).
- If "Super Bass" does not match a project, a table, or a row in `public.app_table_registry` (or `table_index` in Architecture), **stop and ask** which project and table it means. Do not guess.
- Record the project id and table name for the rest of this session.

## Step 1: classify every statement before it runs

| Class | Statements | Rule |
|---|---|---|
| Read | `SELECT`, `EXPLAIN`, `information_schema` lookups | Run. No question. |
| Write | `INSERT`, `UPDATE` (with a `WHERE` clause), `CREATE` of a new object | Needs the session write grant (Step 2). |
| Destructive | `DELETE`, `TRUNCATE`, `DROP` (any object), `ALTER ... DROP`, `UPDATE` with no `WHERE` | Needs a fresh yes for this statement (Step 3). The session grant does not cover it. |

Anything you cannot classify counts as destructive.

## Step 2: the session write grant (asked once)

The first time a write is needed in this session:

1. Stop and ask, in one short message: "May I write to the Family and Architecture databases this session (all tables)? I will still ask again before any delete or drop." Say briefly what the first write does.
2. Wait for a plain yes. Silence, "maybe", or a question back is not a yes.
3. If yes, the grant lasts for this session only and covers every table in both linked projects (Family and Architecture). Ask only once; a new table or the other project is not a reason to ask again. It does not carry to future sessions.
4. Every later plain write runs without another question. Tell the user what was written in the final message.

A "no" means no writes. Read the table and report instead.

## Step 3: destructive statements (asked every time)

Before any `DELETE`, `TRUNCATE`, `DROP`, or `ALTER ... DROP`:

1. Show the exact SQL in a code block.
2. Show the effect: for a `DELETE` or `TRUNCATE`, run a `SELECT count(*)` with the same `WHERE` clause first and report the number of rows. For a `DROP`, report what depends on the object (use `app_table_registry` and the registry rule "check who depends on it").
3. Ask: "Run this destructive statement on Super Bass? Yes or no." Wait for a yes that is about this statement.
4. Run it only after that yes. Then read back the result and report it.

Rules:
- A yes to one statement covers that statement only. The next delete or drop asks again, even if it is in the same turn or looks like the same kind of change.
- A session grant from Step 2 never covers a destructive statement.
- Do not batch several destructive statements under one question. Ask for each.
- Prefer a rolled-back test first (`BEGIN; ...; ROLLBACK;`) where the tool allows it, and say so. A rollback test is still a write to the database, so it needs the Step 2 grant before it runs.

## Step 4: migrations

`apply_migration` is a write. If the migration contains any destructive statement, treat the whole migration as destructive: show every statement and ask once for the migration. That yes covers only that migration.

## What this skill does not do

- It is a rule for Claude to follow. It does not stop the tools themselves. For a hard stop, add a `PreToolUse` hook (use `/update-config`).
- It does not touch the access rules in `04 AI/Supabase/`. Schema and policy changes still follow `/supabase-setup`.

## Reporting

End with a short list: what was read, what was written (table and row count), and every destructive statement that ran with the yes that allowed it. If a destructive statement was refused or not asked for, say that too.
