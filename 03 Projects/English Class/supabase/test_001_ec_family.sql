-- Rolled-back test for 001_ec_family.sql. Runs the migration inside one transaction, checks, then fails on purpose
-- with the results in the message, which rolls everything back. Expected message: EC TEST PASS.
begin;
-- English Class: the learner's private tutoring record in the Family Supabase project.
-- Re-runnable. Holds personal profile, plans, submissions, critiques, error ledger, assessments and reading log.
-- Generic lessons, worksheets and rubrics are NOT here; they live in the repo (content/). Rows refer to them by repo id.
-- A sign-in is linked to one family member by hand (insert into ec_members). Nobody links themselves.
-- Only the publishable key is used in the browser.

create table if not exists public.ec_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  family_member_id uuid not null references public.family_members(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_profile (
  member_id uuid primary key references public.family_members(id) on delete cascade,
  background_context text check (char_length(background_context) <= 4000),
  stated_goals jsonb not null default '[]'::jsonb check (jsonb_typeof(stated_goals) = 'array'),
  voice_descriptors jsonb not null default '{}'::jsonb check (jsonb_typeof(voice_descriptors) = 'object'),
  guardrail_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(guardrail_preferences) = 'object'),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  sprint_number integer not null check (sprint_number > 0),
  theme_title text not null check (char_length(theme_title) between 1 and 120),
  lesson_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(lesson_ids) = 'array'),
  error_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(error_ids) = 'array'),
  pedagogical_method text,
  weekly_plan jsonb not null default '{}'::jsonb check (jsonb_typeof(weekly_plan) = 'object'),
  status text not null default 'planned' check (status in ('planned', 'active', 'completed')),
  review_notes text,
  start_date date,
  end_date date,
  check (end_date is null or start_date is null or end_date >= start_date),
  unique (member_id, sprint_number)
);

create table if not exists public.ec_submissions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  plan_id uuid references public.ec_plans(id) on delete set null,
  submission_type text not null check (submission_type in ('intake', 'drill', 'essay', 'fiction', 'logic_check', 'revision')),
  prompt_ref text check (char_length(prompt_ref) <= 80),
  prompt_text text check (char_length(prompt_text) <= 4000),
  content_text text not null check (char_length(content_text) between 1 and 40000),
  word_count integer check (word_count is null or word_count >= 0),
  parent_id uuid references public.ec_submissions(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_critiques (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  submission_id uuid not null references public.ec_submissions(id) on delete cascade,
  core_claim text check (char_length(core_claim) <= 2000),
  strengths jsonb not null default '[]'::jsonb check (jsonb_typeof(strengths) = 'array'),
  findings jsonb not null default '[]'::jsonb check (jsonb_typeof(findings) = 'array'),
  logic_notes jsonb not null default '[]'::jsonb check (jsonb_typeof(logic_notes) = 'array'),
  socratic_questions jsonb not null default '[]'::jsonb check (jsonb_typeof(socratic_questions) = 'array'),
  source text not null default 'pasted-ai' check (source in ('pasted-ai', 'manual')),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_errors (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  category text not null check (category in ('prose', 'structure', 'logic', 'reading')),
  pattern_name text not null check (char_length(pattern_name) between 1 and 80),
  description text check (char_length(description) <= 2000),
  occurrence_count integer not null default 1 check (occurrence_count >= 0),
  status text not null default 'active' check (status in ('active', 'improving', 'resolved')),
  first_seen timestamptz not null default timezone('utc', now()),
  last_seen timestamptz not null default timezone('utc', now()),
  unique (member_id, pattern_name)
);

create table if not exists public.ec_assessments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  assessment_type text not null check (assessment_type in ('baseline', 'quarterly', 'sprint_exit')),
  score_clarity numeric check (score_clarity is null or score_clarity between 1 and 10),
  score_syntax_variety numeric check (score_syntax_variety is null or score_syntax_variety between 1 and 10),
  score_logical_rigor numeric check (score_logical_rigor is null or score_logical_rigor between 1 and 10),
  score_concrete_detail numeric check (score_concrete_detail is null or score_concrete_detail between 1 and 10),
  score_economy numeric check (score_economy is null or score_economy between 1 and 10),
  score_close_reading numeric check (score_close_reading is null or score_close_reading between 1 and 10),
  qualitative_summary text check (char_length(qualitative_summary) <= 4000),
  assessed_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ec_reading_log (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  author text not null check (char_length(author) between 1 and 200),
  genre text,
  pedagogical_focus text,
  user_response text check (char_length(user_response) <= 8000),
  ai_reading_critique text check (char_length(ai_reading_critique) <= 8000),
  completed_at timestamptz not null default timezone('utc', now())
);

create or replace function public.ec_is_member()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.ec_members where user_id = auth.uid()); $$;

create or replace function public.ec_my_member()
returns uuid language sql stable security definer set search_path = public
as $$ select family_member_id from public.ec_members where user_id = auth.uid(); $$;

revoke all on function public.ec_is_member() from public, anon;
revoke all on function public.ec_my_member() from public, anon;
grant execute on function public.ec_is_member() to authenticated;
grant execute on function public.ec_my_member() to authenticated;

alter table public.ec_members enable row level security;
alter table public.ec_profile enable row level security;
alter table public.ec_plans enable row level security;
alter table public.ec_submissions enable row level security;
alter table public.ec_critiques enable row level security;
alter table public.ec_errors enable row level security;
alter table public.ec_assessments enable row level security;
alter table public.ec_reading_log enable row level security;

revoke all on public.ec_members, public.ec_profile, public.ec_plans, public.ec_submissions,
  public.ec_critiques, public.ec_errors, public.ec_assessments, public.ec_reading_log from anon;
grant select on public.ec_members to authenticated;
grant select, insert, update, delete on public.ec_profile, public.ec_plans, public.ec_submissions,
  public.ec_critiques, public.ec_errors, public.ec_assessments, public.ec_reading_log to authenticated;

drop policy if exists "ec own link" on public.ec_members;
create policy "ec own link" on public.ec_members
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "ec profile own rows" on public.ec_profile;
create policy "ec profile own rows" on public.ec_profile
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec plans own rows" on public.ec_plans;
create policy "ec plans own rows" on public.ec_plans
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec submissions own rows" on public.ec_submissions;
create policy "ec submissions own rows" on public.ec_submissions
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec critiques own rows" on public.ec_critiques;
create policy "ec critiques own rows" on public.ec_critiques
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec errors own rows" on public.ec_errors;
create policy "ec errors own rows" on public.ec_errors
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec assessments own rows" on public.ec_assessments;
create policy "ec assessments own rows" on public.ec_assessments
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

drop policy if exists "ec reading own rows" on public.ec_reading_log;
create policy "ec reading own rows" on public.ec_reading_log
  for all to authenticated using (member_id = public.ec_my_member()) with check (member_id = public.ec_my_member());

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'english-class', v.object_name, 'table', 'owner', v.description, 'ShimmyCane/Index'
from (values
  ('ec_members', 'English Class: links one family sign-in to one family member. Set by hand; each signed-in person reads only their own link.'),
  ('ec_profile', 'English Class: the learner''s private tutoring profile (background, goals, voice, guardrails). Own rows only.'),
  ('ec_plans', 'English Class: the learner''s sprint plans, referring to repo lesson ids. Own rows only.'),
  ('ec_submissions', 'English Class: the learner''s writing, drills and intake samples. Own rows only.'),
  ('ec_critiques', 'English Class: critiques for each submission, pasted from an AI chat and validated. Own rows only.'),
  ('ec_errors', 'English Class: recurring prose, structure, logic and reading habits with counts. Own rows only.'),
  ('ec_assessments', 'English Class: baseline and quarterly scores on six axes. Own rows only.'),
  ('ec_reading_log', 'English Class: the learner''s reading and reflection log. Own rows only.')
) as v(object_name, description)
where not exists (
  select 1 from public.app_table_registry r where r.app = 'english-class' and r.object_name = v.object_name
);

do $$
declare
  rls_count int; policy_count int; registry_count int; uniq_count int;
  anon_blocked boolean; auth_allowed boolean; fn_ok boolean; ok boolean;
begin
  select count(*) into rls_count from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname like 'ec\_%' and c.relkind = 'r' and c.relrowsecurity;
  select count(*) into policy_count from pg_policies where schemaname = 'public' and tablename like 'ec\_%';
  select count(*) into registry_count from public.app_table_registry where app = 'english-class';
  select count(*) into uniq_count from pg_constraint where contype = 'u'
    and conrelid in ('public.ec_plans'::regclass, 'public.ec_errors'::regclass);
  anon_blocked := not has_table_privilege('anon', 'public.ec_profile', 'select')
              and not has_table_privilege('anon', 'public.ec_submissions', 'insert');
  auth_allowed := has_table_privilege('authenticated', 'public.ec_submissions', 'insert');
  fn_ok := has_function_privilege('authenticated', 'public.ec_my_member()', 'execute')
       and not has_function_privilege('anon', 'public.ec_my_member()', 'execute');
  ok := rls_count = 8 and policy_count = 8 and registry_count = 8 and uniq_count = 2
        and anon_blocked and auth_allowed and fn_ok;
  if ok then
    raise exception 'EC TEST PASS: rls=% policies=% registry=% unique=% anon_blocked=% auth_allowed=% functions_ok=% (rolled back)',
      rls_count, policy_count, registry_count, uniq_count, anon_blocked, auth_allowed, fn_ok;
  else
    raise exception 'EC TEST FAIL: rls=% policies=% registry=% unique=% anon_blocked=% auth_allowed=% functions_ok=% (rolled back)',
      rls_count, policy_count, registry_count, uniq_count, anon_blocked, auth_allowed, fn_ok;
  end if;
end $$;

rollback;
