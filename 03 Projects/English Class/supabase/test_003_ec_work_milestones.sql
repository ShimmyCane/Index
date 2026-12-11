-- Rolled-back test for 003_ec_work_milestones.sql. Expected: EC TEST 003 PASS.
begin;
-- English Class round 3: photos of handwritten or printed work (private bucket) and milestone snapshots.
-- Re-runnable. Family Supabase project. Access follows 002: any linked family login (one shared admin login).
-- Each row names its family member (member_id). Photos sit in the private bucket ec-work, one folder per family member.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ec-work', 'ec-work', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.ec_work (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  submission_id uuid references public.ec_submissions(id) on delete set null,
  storage_path text not null check (char_length(storage_path) between 1 and 200),
  kind text not null check (kind in ('printed_worksheet', 'handwritten', 'screen_capture')),
  caption text check (char_length(caption) <= 500),
  taken_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_milestones (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  taken_at timestamptz not null default timezone('utc', now()),
  scores jsonb not null default '{}'::jsonb check (jsonb_typeof(scores) = 'object'),
  objectives jsonb not null default '[]'::jsonb check (jsonb_typeof(objectives) = 'array'),
  summary text check (char_length(summary) <= 4000),
  submission_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(submission_ids) = 'array'),
  work_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(work_ids) = 'array'),
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.ec_work enable row level security;
alter table public.ec_milestones enable row level security;
revoke all on public.ec_work, public.ec_milestones from anon;
grant select, insert, update, delete on public.ec_work, public.ec_milestones to authenticated;

drop policy if exists "ec family login work" on public.ec_work;
create policy "ec family login work" on public.ec_work
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login milestones" on public.ec_milestones;
create policy "ec family login milestones" on public.ec_milestones
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec work bucket read" on storage.objects;
create policy "ec work bucket read" on storage.objects
  for select to authenticated using (bucket_id = 'ec-work' and public.ec_is_member());

drop policy if exists "ec work bucket write" on storage.objects;
create policy "ec work bucket write" on storage.objects
  for all to authenticated
  using (bucket_id = 'ec-work' and public.ec_is_member())
  with check (bucket_id = 'ec-work' and public.ec_is_member());

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'english-class', v.object_name, 'table', 'owner', v.description, 'ShimmyCane/Index'
from (values
  ('ec_work', 'English Class: photos of handwritten or printed work, indexed by family member. Files are in the private bucket ec-work (one folder per family member). Any family login linked in ec_members reads and writes these rows.'),
  ('ec_milestones', 'English Class: milestone snapshots (scores, objectives, summary, links to submissions and work) kept before older history is compacted. Any family login linked in ec_members reads and writes these rows.')
) as v(object_name, description)
where not exists (
  select 1 from public.app_table_registry r where r.app = 'english-class' and r.object_name = v.object_name
);

do $$
declare
  rls_count int; ec_policies int; bucket_private boolean; reg int; anon_blocked boolean; auth_ok boolean; ok boolean;
begin
  select count(*) into rls_count from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('ec_work', 'ec_milestones') and c.relrowsecurity;
  select count(*) into ec_policies from pg_policies where schemaname = 'public'
    and tablename in ('ec_work', 'ec_milestones') and policyname like 'ec family login%';
  bucket_private := exists (select 1 from storage.buckets where id = 'ec-work' and public = false and file_size_limit = 8388608);
  reg := (select count(*) from public.app_table_registry where app = 'english-class' and object_name in ('ec_work', 'ec_milestones'));
  anon_blocked := not has_table_privilege('anon', 'public.ec_work', 'select') and not has_table_privilege('anon', 'public.ec_milestones', 'select');
  auth_ok := has_table_privilege('authenticated', 'public.ec_work', 'insert') and has_table_privilege('authenticated', 'public.ec_milestones', 'insert');
  ok := rls_count = 2 and ec_policies = 2 and bucket_private and reg = 2 and anon_blocked and auth_ok;
  if ok then
    raise exception 'EC TEST 003 PASS: rls=% policies=% bucket_private=% registry=% anon_blocked=% auth_ok=% (rolled back)', rls_count, ec_policies, bucket_private, reg, anon_blocked, auth_ok;
  else
    raise exception 'EC TEST 003 FAIL: rls=% policies=% bucket_private=% registry=% anon_blocked=% auth_ok=% (rolled back)', rls_count, ec_policies, bucket_private, reg, anon_blocked, auth_ok;
  end if;
end $$;
rollback;
