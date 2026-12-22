-- Drawing on Vellum. Architecture project (xabgankckrcuhcgdolrg).
-- Needs public.platform_is_owner(), public.table_index and public.app_table_registry (all already there).
-- Owner only. Re-runnable.

create table if not exists public.vl_boards (
  id text primary key,
  name text not null default '',
  view jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vl_models (
  id text primary key,
  name text not null default '',
  units text not null default 'in' check (units = 'in'),
  created_at timestamptz not null default now()
);

create table if not exists public.vl_sheets (
  id text primary key,
  board_id text not null references public.vl_boards(id) on delete cascade,
  kind text not null check (kind in ('plan', 'elevation', 'section', 'view', 'sketch')),
  face text check (face in ('south', 'north', 'east', 'west')),
  cut numeric,
  name text not null default '',
  rect jsonb not null,
  win jsonb not null,
  strokes jsonb not null default '[]'::jsonb,
  speech jsonb not null default '[]'::jsonb,
  takes jsonb not null default '[]'::jsonb,
  note text not null default '',
  package jsonb,
  status text not null default 'draft' check (status in ('draft', 'sent', 'read')),
  reply text not null default '',
  made_at integer,
  preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vl_ops (
  id text primary key default gen_random_uuid()::text,
  model_id text not null references public.vl_models(id) on delete cascade,
  seq integer not null,
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'rejected')),
  rev integer,
  batch text,
  author text not null default 'ai' check (author in ('seed', 'ai', 'user')),
  sheet_id text,
  note text,
  op jsonb not null check (jsonb_typeof(op) = 'object' and op ? 'op' and op ? 'id'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vl_ops_accepted_has_rev check (status <> 'accepted' or rev is not null)
);

create table if not exists public.vl_notes (
  id text primary key,
  sheet_id text,
  body text not null check (length(body) between 1 and 4000),
  build text,
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);

create index if not exists vl_sheets_board_idx on public.vl_sheets (board_id);
create index if not exists vl_ops_model_idx on public.vl_ops (model_id, seq);

alter table public.vl_boards enable row level security;
revoke all on public.vl_boards from anon;
drop policy if exists "vl owner only" on public.vl_boards;
create policy "vl owner only" on public.vl_boards for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

alter table public.vl_models enable row level security;
revoke all on public.vl_models from anon;
drop policy if exists "vl owner only" on public.vl_models;
create policy "vl owner only" on public.vl_models for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

alter table public.vl_sheets enable row level security;
revoke all on public.vl_sheets from anon;
drop policy if exists "vl owner only" on public.vl_sheets;
create policy "vl owner only" on public.vl_sheets for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

alter table public.vl_ops enable row level security;
revoke all on public.vl_ops from anon;
drop policy if exists "vl owner only" on public.vl_ops;
create policy "vl owner only" on public.vl_ops for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

alter table public.vl_notes enable row level security;
revoke all on public.vl_notes from anon;
drop policy if exists "vl owner only" on public.vl_notes;
create policy "vl owner only" on public.vl_notes for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

-- The operation log is history: the app may add and change status, never delete.
revoke delete, truncate on public.vl_ops from authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('vl-media', 'vl-media', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "vl media owner only" on storage.objects;
create policy "vl media owner only" on storage.objects for all to authenticated
  using (bucket_id = 'vl-media' and (select public.platform_is_owner()))
  with check (bucket_id = 'vl-media' and (select public.platform_is_owner()));

insert into public.table_index (table_name, project, purpose) values
  ('vl_boards', 'Drawing on Vellum', 'Boards of sheets'),
  ('vl_models', 'Drawing on Vellum', 'Design models: name and units'),
  ('vl_sheets', 'Drawing on Vellum', 'Sheets: position, frame, strokes, spoken words, preview, the package sent to the AI'),
  ('vl_ops', 'Drawing on Vellum', 'Log of proposed, accepted and rejected model operations (the source of truth for the model)'),
  ('vl_notes', 'Drawing on Vellum', 'Notes for improvement from the page')
on conflict (table_name) do update set project = excluded.project, purpose = excluded.purpose;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
  ('drawing-on-vellum', 'vl_boards', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Boards of sheets', 'ShimmyCane/Index'),
  ('drawing-on-vellum', 'vl_models', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Design models: name and units', 'ShimmyCane/Index'),
  ('drawing-on-vellum', 'vl_sheets', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Sheets: position, frame, strokes, spoken words, preview, the package sent to the AI', 'ShimmyCane/Index'),
  ('drawing-on-vellum', 'vl_ops', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Log of proposed, accepted and rejected model operations (the source of truth for the model)', 'ShimmyCane/Index'),
  ('drawing-on-vellum', 'vl_notes', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Notes for improvement from the page', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
