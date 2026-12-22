-- My Curiosities: the tutor's tables in the Family Supabase project (prefix mc_).
-- Re-runnable. Schema only: profiles, observations and plans about people are never written in this repo.
--
-- Two layers, because the family shares ONE sign-in (the children's devices use it too):
--   App layer   : readable and writable by the family login (a sign-in that has a row in family_user_roles).
--   Tutor layer : no browser access at all. Only the database owner (dashboard, or a Claude Code run) reads it.
-- "authenticated using (true)" is not used: an account without a family role sees nothing.
-- Needs public.family_members, public.family_role() and public.app_table_registry.

-- ---------- App layer ----------

create table if not exists public.mc_profiles (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null default 'person' check (kind in ('person', 'family')),
  family_member_id uuid unique references public.family_members(id) on delete restrict,
  display_name     text not null unique check (char_length(display_name) between 1 and 40),
  age_band         text check (age_band in ('under 5', '5 to 7', '8 to 11', '12 to 17', 'adult')),
  about            text check (char_length(about) <= 1200),
  confirmed_on     date,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check ((kind = 'family') = (family_member_id is null))
);

create table if not exists public.mc_topics (
  id          text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 60),
  parent_id   text references public.mc_topics(id) on delete set null,
  name        text not null check (char_length(name) between 1 and 80),
  area        text not null check (area in ('numbers', 'nature', 'making', 'music', 'language', 'history', 'technology', 'people', 'money', 'architecture')),
  blurb       text check (char_length(blurb) <= 400),
  repo_path   text check (char_length(repo_path) <= 300),
  repos       text[] not null default '{}',
  status      text not null default 'seed' check (status in ('seed', 'researched', 'lesson ready', 'resting')),
  updated_at  timestamptz not null default now(),
  check (parent_id is distinct from id)
);

create table if not exists public.mc_profile_topics (
  profile_id   uuid not null references public.mc_profiles(id) on delete cascade,
  topic_id     text not null references public.mc_topics(id) on delete cascade,
  interest     smallint check (interest between 1 and 5),
  lens         text check (char_length(lens) <= 200),
  status       text not null default 'suggested' check (status in ('suggested', 'active', 'resting', 'done', 'not for me')),
  last_seen_at timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (profile_id, topic_id)
);

create table if not exists public.mc_rooms (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.mc_profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  sort       integer not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (profile_id, name)
);

create table if not exists public.mc_room_topics (
  room_id  uuid not null references public.mc_rooms(id) on delete cascade,
  topic_id text not null references public.mc_topics(id) on delete cascade,
  primary key (room_id, topic_id)
);

create table if not exists public.mc_capstones (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.mc_profiles(id) on delete cascade,
  kind       text not null check (kind in ('performance', 'presentation', 'object', 'piece of work', 'music', 'lesson', 'other')),
  name       text not null check (char_length(name) between 1 and 120),
  made_on    date,
  memory     text check (char_length(memory) <= 2000),
  topic_ids  text[] not null default '{}',
  status     text not null default 'idea' check (status in ('idea', 'planned', 'making', 'pinned')),
  created_at timestamptz not null default now()
);

create table if not exists public.mc_prompts (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.mc_profiles(id) on delete cascade,
  topic_id   text references public.mc_topics(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 500),
  options    jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  why        text check (char_length(why) <= 300),
  hint       text check (char_length(hint) <= 300),
  sort       integer not null default 0,
  status     text not null default 'planned' check (status in ('planned', 'sent', 'answered', 'skipped')),
  created_at timestamptz not null default now()
);

create table if not exists public.mc_responses (
  id          uuid primary key default gen_random_uuid(),
  prompt_id   uuid not null references public.mc_prompts(id) on delete cascade,
  answer      text not null check (char_length(answer) between 1 and 2000),
  answered_at timestamptz not null default now(),
  read_by_tutor_at timestamptz
);

-- ---------- Tutor layer (no browser access) ----------

create table if not exists public.mc_observations (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.mc_profiles(id) on delete cascade,
  kind        text not null check (kind in ('interest', 'strength', 'made', 'way of learning', 'what stops', 'question', 'goal', 'unknown')),
  statement   text not null check (char_length(statement) between 1 and 600),
  basis       text not null check (basis in ('said or did', 'someone observed', 'inferred')),
  confidence  text not null check (confidence in ('strong', 'some', 'guess')),
  source      text not null check (char_length(source) between 1 and 300),
  status      text not null default 'current' check (status in ('current', 'corrected', 'superseded')),
  noted_on    date not null default current_date,
  unique (profile_id, statement)
);

create table if not exists public.mc_plans (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.mc_profiles(id) on delete cascade,
  kind       text not null check (kind in ('next step', 'explore', 'together', 'ask', 'idea')),
  title      text not null check (char_length(title) between 1 and 160),
  body       text check (char_length(body) <= 1500),
  topic_ids  text[] not null default '{}',
  sort       integer not null default 0,
  status     text not null default 'open' check (status in ('open', 'doing', 'done', 'dropped')),
  created_at timestamptz not null default now(),
  unique (profile_id, title)
);

create table if not exists public.mc_rules (
  id    text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  body  text not null check (char_length(body) between 1 and 500),
  source text,
  sort  integer not null default 0
);

create table if not exists public.mc_runs (
  id          uuid primary key default gen_random_uuid(),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  status      text not null default 'running' check (status in ('running', 'done', 'resting')),
  note        text check (char_length(note) <= 1000)
);

create index if not exists mc_prompts_profile_idx on public.mc_prompts (profile_id, status, sort);
create index if not exists mc_responses_prompt_idx on public.mc_responses (prompt_id);
create index if not exists mc_capstones_profile_idx on public.mc_capstones (profile_id);
create index if not exists mc_profile_topics_topic_idx on public.mc_profile_topics (topic_id);
create index if not exists mc_room_topics_topic_idx on public.mc_room_topics (topic_id);
create index if not exists mc_prompts_topic_idx on public.mc_prompts (topic_id);
create index if not exists mc_topics_parent_idx on public.mc_topics (parent_id);

-- ---------- Access ----------

do $$
declare t text;
begin
  foreach t in array array['mc_profiles','mc_topics','mc_profile_topics','mc_rooms','mc_room_topics','mc_capstones','mc_prompts','mc_responses'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists "mc family login" on public.%I', t);
  end loop;
  foreach t in array array['mc_observations','mc_plans','mc_rules','mc_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- The family login reads profiles and topics but does not change them; the tutor run does.
grant select on public.mc_profiles, public.mc_topics to authenticated;
grant select, insert, update on public.mc_profile_topics, public.mc_rooms, public.mc_capstones to authenticated;
grant select, insert, delete on public.mc_room_topics to authenticated;
grant select on public.mc_prompts to authenticated;
grant update (status) on public.mc_prompts to authenticated;
grant select, insert on public.mc_responses to authenticated;

do $$
declare t text;
begin
  foreach t in array array['mc_profiles','mc_topics','mc_profile_topics','mc_rooms','mc_room_topics','mc_capstones','mc_prompts','mc_responses'] loop
    execute format('create policy "mc family login" on public.%I for all to authenticated using ((select public.family_role()) is not null) with check ((select public.family_role()) is not null)', t);
  end loop;
end $$;

-- ---------- Registry ----------

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
  ('my-curiosities', 'mc_profiles', 'table', 'owner', 'My Curiosities (03 Projects/My Curiosities): one row per person plus one for the family. Kind words only: the person may read it. Family login reads.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_topics', 'table', 'owner', 'My Curiosities: shared topic map; repo_path points at the public research note. No per-person notes. Family login reads.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_profile_topics', 'table', 'owner', 'My Curiosities: a person''s link to a topic: their own interest rating, their lens, and a status.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_rooms', 'table', 'owner', 'My Curiosities: rooms made by a person with the tutor.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_room_topics', 'table', 'owner', 'My Curiosities: which topics sit in which room.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_capstones', 'table', 'owner', 'My Curiosities: capstones and the memories pinned to them.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_prompts', 'table', 'owner', 'My Curiosities: questions the tutor has planned for a person. The app may change the status only.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_responses', 'table', 'owner', 'My Curiosities: answers as written, read by the tutor run.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_observations', 'table', 'owner', 'My Curiosities, tutor layer: evidence behind a profile, with source and confidence. No browser access.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_plans', 'table', 'owner', 'My Curiosities, tutor layer: the plan for each person and for the family. No browser access.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_rules', 'table', 'owner', 'My Curiosities, tutor layer: rules the tutor reads first. No browser access.', 'ShimmyCane/Index'),
  ('my-curiosities', 'mc_runs', 'table', 'owner', 'My Curiosities, tutor layer: log of tutor runs. No browser access.', 'ShimmyCane/Index'),
  ('my-curiosities', 'family_members', 'table', 'reads', 'My Curiosities: links a profile to the shared roster.', 'ShimmyCane/Index'),
  ('my-curiosities', 'family_role', 'function', 'reads', 'My Curiosities: policies check that the sign-in has a family role.', 'ShimmyCane/Index')
on conflict (app, object_name) do update set description = excluded.description, access = excluded.access, repo = excluded.repo;
