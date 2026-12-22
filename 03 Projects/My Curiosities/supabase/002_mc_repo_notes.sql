-- Notes from the tutor to each repo. Read and updated by Claude Code sessions through the Supabase connector.
-- Tutor layer: no browser access. A note may end up in a public repo, so it never holds anything about a person.
begin;
create table if not exists public.mc_repo_notes (
  id uuid primary key default gen_random_uuid(),
  repo text not null check (repo ~ '^[A-Za-z0-9._-]+(/[A-Za-z0-9._ -]+)?$'),
  kind text not null default 'idea' check (kind in ('idea','fix','question','learning')),
  title text not null check (length(title) between 1 and 160),
  body text not null default '' check (length(body) <= 4000),
  ticket_url text,
  status text not null default 'open' check (status in ('open','taken','done','dropped')),
  reply text check (length(reply) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (repo, title)
);
create index if not exists mc_repo_notes_open on public.mc_repo_notes (lower(repo), status);
alter table public.mc_repo_notes enable row level security;
revoke all on public.mc_repo_notes from anon, authenticated;
insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
  ('my-curiosities', 'mc_repo_notes', 'table', 'owner', 'My Curiosities: notes from the tutor to each repo. Claude Code only; no browser access.', 'ShimmyCane/Index')
on conflict do nothing;
commit;
