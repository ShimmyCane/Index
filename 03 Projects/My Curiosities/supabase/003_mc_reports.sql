-- Dated reports per person, subject and lesson. Tutor layer: no browser access.
-- Applied to the Family project 2026-12-31 (migration mc_reports).
create table if not exists public.mc_reports (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.mc_profiles(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 60),
  role text not null default 'learner' check (role in ('learner','mentor')),
  observed_on date not null,
  title text not null check (length(title) between 1 and 160),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, subject, role, observed_on, title)
);
comment on table public.mc_reports is 'My Curiosities, tutor layer: one dated report per person, subject and lesson. No browser access.';
alter table public.mc_reports enable row level security;
revoke all on public.mc_reports from anon, authenticated;
insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
select 'my-curiosities','mc_reports','table','owner','My Curiosities, tutor layer: dated learner and mentor reports by subject. No browser access.','ShimmyCane/Index'
where not exists (select 1 from public.app_table_registry where object_name='mc_reports');
