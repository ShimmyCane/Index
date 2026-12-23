-- Drawing on Vellum: keyboard shortcut profiles. Architecture project (xabgankckrcuhcgdolrg).
-- Needs public.platform_is_owner(), public.table_index and public.app_table_registry (all already there).
-- Owner only. Adds one table; nothing else is changed. Re-runnable.

create table if not exists public.vl_key_profiles (
  id text primary key,
  name text not null check (length(name) between 1 and 60),
  keys jsonb not null default '{}'::jsonb check (jsonb_typeof(keys) = 'object'),
  default_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vl_key_profiles enable row level security;
revoke all on public.vl_key_profiles from anon;
drop policy if exists "vl owner only" on public.vl_key_profiles;
create policy "vl owner only" on public.vl_key_profiles for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

insert into public.table_index (table_name, project, purpose) values
  ('vl_key_profiles', 'Drawing on Vellum', 'Keyboard shortcut profiles; the newest default_at is what a new device starts with')
on conflict (table_name) do update set project = excluded.project, purpose = excluded.purpose;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
  ('drawing-on-vellum', 'vl_key_profiles', 'table', 'owner', 'Drawing on Vellum (03 Projects/Drawing on Vellum): Keyboard shortcut profiles', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
