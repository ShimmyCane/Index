begin;
-- Listen to Dad: family sign-in link, shared sayings, clip index and a private clip bucket.
-- Re-runnable. Family Supabase project. Only the publishable key is used in the browser.
-- A sign-in is linked to one family member by hand (insert into listen_members); nobody links themselves.

create table if not exists public.listen_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  family_member_id uuid not null references public.family_members(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.listen_sayings (
  id text primary key,
  emoji text not null,
  text text not null check (char_length(text) between 1 and 60),
  stock boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.listen_clips (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  saying_id text not null,
  layer text not null check (layer in ('calm', 'firm', 'serious')),
  storage_path text not null check (char_length(storage_path) between 1 and 200),
  made_at timestamptz not null default timezone('utc', now()),
  unique (member_id, saying_id, layer)
);

create or replace function public.listen_is_member()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.listen_members where user_id = auth.uid()); $$;

create or replace function public.listen_my_member()
returns uuid language sql stable security definer set search_path = public
as $$ select family_member_id from public.listen_members where user_id = auth.uid(); $$;

revoke all on function public.listen_is_member() from public, anon;
revoke all on function public.listen_my_member() from public, anon;
grant execute on function public.listen_is_member() to authenticated;
grant execute on function public.listen_my_member() to authenticated;

alter table public.listen_members enable row level security;
alter table public.listen_sayings enable row level security;
alter table public.listen_clips enable row level security;

revoke all on public.listen_members, public.listen_sayings, public.listen_clips from anon;
grant select on public.listen_members to authenticated;
grant select, insert, update, delete on public.listen_sayings, public.listen_clips to authenticated;

drop policy if exists "listen own link" on public.listen_members;
create policy "listen own link" on public.listen_members
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "listen members manage sayings" on public.listen_sayings;
create policy "listen members manage sayings" on public.listen_sayings
  for all to authenticated using (public.listen_is_member()) with check (public.listen_is_member());

drop policy if exists "listen members read clips" on public.listen_clips;
create policy "listen members read clips" on public.listen_clips
  for select to authenticated using (public.listen_is_member());

drop policy if exists "listen members write own clips" on public.listen_clips;
create policy "listen members write own clips" on public.listen_clips
  for all to authenticated
  using (member_id = public.listen_my_member())
  with check (member_id = public.listen_my_member());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listen-clips', 'listen-clips', false, 2097152,
        array['audio/webm', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/mpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "listen clips read" on storage.objects;
create policy "listen clips read" on storage.objects
  for select to authenticated using (bucket_id = 'listen-clips' and public.listen_is_member());

drop policy if exists "listen clips write own folder" on storage.objects;
create policy "listen clips write own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'listen-clips' and (storage.foldername(name))[1] = public.listen_my_member()::text)
  with check (bucket_id = 'listen-clips' and (storage.foldername(name))[1] = public.listen_my_member()::text);

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'listen-to-dad', v.object_name, 'table', 'owner', v.description, 'ShimmyCane/Index'
from (values
  ('listen_members', 'Listen to Dad: links one family sign-in to one family member. Set by hand; each signed-in person reads only their own link.'),
  ('listen_sayings', 'Listen to Dad: the shared sayings and emojis, stock and lab. Written by linked family members.'),
  ('listen_clips', 'Listen to Dad: index of each member''s recorded clips (saying, layer, storage path). The audio is in the private bucket listen-clips, one folder per member. Each member writes only their own.')
) as v(object_name, description)
where not exists (
  select 1 from public.app_table_registry r where r.app = 'listen-to-dad' and r.object_name = v.object_name
);
select (select count(*) from pg_policies where schemaname='public' and tablename like 'listen\_%') as listen_policies, (select count(*) from storage.buckets where id='listen-clips' and public=false) as bucket_private, (select count(*) from public.app_table_registry where app='listen-to-dad') as registry;
rollback;
