-- TEST. Changes nothing. The expected "error" reads:
-- RESULT: rls_on=1 anon_grants=0 owner_sees=1 stranger_sees=0 stranger_insert=refused anon_read=refused
begin;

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

do $$
declare
  owner_n int; other_n int; stranger_insert text := 'allowed'; anon_read text := 'allowed'; rls_on int; anon_grants int;
begin
  select count(*) into rls_on from pg_class where relnamespace = 'public'::regnamespace and relname = 'vl_key_profiles' and relrowsecurity;
  select count(*) into anon_grants from information_schema.role_table_grants where table_schema = 'public' and table_name = 'vl_key_profiles' and grantee = 'anon';
  insert into public.platform_owners (user_id, note) values ('00000000-0000-4000-8000-000000000001', 'vl test');
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001"}', true);
  set local role authenticated;
  insert into public.vl_key_profiles (id, name, keys) values ('t-keys', 'Test', '{"tool:pencil":["P"]}');
  select count(*) into owner_n from public.vl_key_profiles where id = 't-keys';
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000002"}', true);
  select count(*) into other_n from public.vl_key_profiles;
  begin insert into public.vl_key_profiles (id, name) values ('t-stranger', 'x'); exception when insufficient_privilege then stranger_insert := 'refused'; end;
  reset role;
  begin set local role anon; perform count(*) from public.vl_key_profiles; exception when insufficient_privilege then anon_read := 'refused'; end;
  reset role;
  raise exception 'RESULT: rls_on=% anon_grants=% owner_sees=% stranger_sees=% stranger_insert=% anon_read=%',
    rls_on, anon_grants, owner_n, other_n, stranger_insert, anon_read;
end $$;

rollback;
