-- Drawing on Vellum 2.1.0: its own tables. Architecture project (xabgankckrcuhcgdolrg).
-- Needs public.platform_is_owner(), public.table_index and public.app_table_registry (all already there).
-- Owner only. Adds nine tables, one function and their triggers; the vl_ tables of 1.7.0 are not touched. Re-runnable.
--
-- Every table has the same shape: id, a few columns, the rest in `data`, updated_at (the device's time of the change),
-- synced_at (the database's time, which devices read on from) and deleted. The app never deletes a row.

create or replace function public.vl2_keep_newer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at > now() + interval '5 minutes' then new.updated_at := now(); end if;   -- a device with a wrong clock
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then return null; end if;                            -- an older copy changes nothing
    new.created_at := old.created_at;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;
revoke execute on function public.vl2_keep_newer() from public, anon, authenticated;

create table if not exists public.vl2_projects (
  id text primary key,
  name text not null default '',
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_sheets (
  id text primary key,
  project_id text not null,
  number text,
  name text,
  kind text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_items (
  id text primary key,
  project_id text not null,
  sheet_id text not null,
  kind text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_ops (
  id text primary key default gen_random_uuid()::text,
  project_id text not null,
  seq integer not null,
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'rejected')),
  rev integer,
  batch text,
  author text not null default 'ai' check (author in ('seed', 'ai', 'user')),
  sheet_id text,
  op jsonb not null check (jsonb_typeof(op) = 'object' and op ? 'op' and op ? 'id'),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  constraint vl2_ops_accepted_has_rev check (status <> 'accepted' or rev is not null)
);
create table if not exists public.vl2_words (
  id text primary key,
  project_id text not null,
  sheet_id text,
  text text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_media (
  id text primary key,
  project_id text not null,
  sheet_id text,
  kind text,
  mime text,
  path text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_notes (
  id text primary key,
  project_id text,
  sheet_id text,
  body text check (length(body) <= 4000),
  status text check (status in ('new', 'done')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_usage (
  id text primary key,
  device text not null,
  day date not null,
  command text not null check (length(command) <= 80),
  uses integer not null default 0,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create table if not exists public.vl2_key_profiles (
  id text primary key,
  name text,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['vl2_projects', 'vl2_sheets', 'vl2_items', 'vl2_ops', 'vl2_words', 'vl2_media', 'vl2_notes', 'vl2_usage', 'vl2_key_profiles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke delete, truncate on public.%I from authenticated', t);
    execute format('drop policy if exists "vl2 owner only" on public.%I', t);
    execute format('create policy "vl2 owner only" on public.%I for all to authenticated using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()))', t);
    execute format('drop trigger if exists vl2_keep_newer on public.%I', t);
    execute format('create trigger vl2_keep_newer before insert or update on public.%I for each row execute function public.vl2_keep_newer()', t);
  end loop;
  foreach t in array array['vl2_sheets', 'vl2_items', 'vl2_ops', 'vl2_words', 'vl2_media', 'vl2_notes'] loop
    execute format('create index if not exists %I on public.%I (project_id, synced_at)', t || '_project_idx', t);
  end loop;
end $$;

insert into public.table_index (table_name, project, purpose) values
  ('vl2_projects', 'Drawing on Vellum', '2.1.0: projects'),
  ('vl2_sheets', 'Drawing on Vellum', '2.1.0: sheets: number, name, kind, place, window, cut'),
  ('vl2_items', 'Drawing on Vellum', '2.1.0: what lies on a sheet, one row each: lines, shapes, text, dimensions, hatches, pictures'),
  ('vl2_ops', 'Drawing on Vellum', '2.1.0: log of proposed and accepted model operations (the source of truth for the model)'),
  ('vl2_words', 'Drawing on Vellum', '2.1.0: what was said or typed about a sheet'),
  ('vl2_media', 'Drawing on Vellum', '2.1.0: pictures and recordings, by their path in vl-media'),
  ('vl2_notes', 'Drawing on Vellum', '2.1.0: notes for improvement'),
  ('vl2_usage', 'Drawing on Vellum', '2.1.0: how often each tool and command is used, by device and day'),
  ('vl2_key_profiles', 'Drawing on Vellum', '2.1.0: keyboard shortcut profiles')
on conflict (table_name) do update set project = excluded.project, purpose = excluded.purpose;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'drawing-on-vellum', table_name, 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): ' || purpose, 'ShimmyCane/Index'
from public.table_index where table_name like 'vl2\_%'
on conflict (app, object_name) do nothing;
