-- Rolled-back test for 001_fp.sql. Expected: FP TEST 001 PASS. Run in one execute_sql call.
-- Contains the same DDL as 001_fp.sql (copied by script), then the checks.
-- Roster checks use any existing family_members name and are skipped if the roster is empty.
begin;
-- Family Priorities: shared two-partner task list in the Family Supabase project (prefix fp_).
-- Re-runnable. All tables: RLS on, anon revoked, signed-in family login has full access (same pattern as Family Habits).
-- Needs public.family_members(name) to be unique and public.app_table_registry to exist.

create table if not exists public.fp_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  emoji text,
  display_order integer,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.fp_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text,
  list_id uuid references public.fp_lists(id) on delete set null,
  owner text not null references public.family_members(name) on update cascade,
  created_by text not null references public.family_members(name) on update cascade,
  status text not null default 'open' check (status in ('open', 'pending', 'completed', 'abandoned')),
  handoff_from text references public.family_members(name) on update cascade,
  handoff_at timestamptz,
  sort_key double precision not null default 0,
  due_date date,
  start_date date,
  end_date date,
  est_hours numeric(6,2) check (est_hours >= 0),
  priority smallint check (priority between 1 and 5),
  price numeric(10,2) check (price >= 0),
  for_tag text,
  snoozed_until date,
  closed_reason text,
  closed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.fp_messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.fp_tasks(id) on delete cascade,
  author text not null references public.family_members(name) on update cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.fp_shopping (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  quantity text,
  ticked boolean not null default false,
  added_by text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists fp_tasks_owner_status_sort_idx on public.fp_tasks (owner, status, sort_key);
create index if not exists fp_messages_task_created_idx on public.fp_messages (task_id, created_at);

create or replace function public.fp_touch_updated_at()
returns trigger language plpgsql set search_path = public
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists fp_tasks_touch_updated_at on public.fp_tasks;
create trigger fp_tasks_touch_updated_at
  before update on public.fp_tasks
  for each row execute function public.fp_touch_updated_at();

alter table public.fp_lists enable row level security;
alter table public.fp_tasks enable row level security;
alter table public.fp_messages enable row level security;
alter table public.fp_shopping enable row level security;

revoke all on public.fp_lists, public.fp_tasks, public.fp_messages, public.fp_shopping from anon;
grant select, insert, update, delete on public.fp_lists, public.fp_tasks, public.fp_messages, public.fp_shopping to authenticated;

drop policy if exists "Authenticated can read fp_lists" on public.fp_lists;
create policy "Authenticated can read fp_lists"
  on public.fp_lists for select to authenticated using (true);
drop policy if exists "Authenticated can manage fp_lists" on public.fp_lists;
create policy "Authenticated can manage fp_lists"
  on public.fp_lists for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated can read fp_tasks" on public.fp_tasks;
create policy "Authenticated can read fp_tasks"
  on public.fp_tasks for select to authenticated using (true);
drop policy if exists "Authenticated can manage fp_tasks" on public.fp_tasks;
create policy "Authenticated can manage fp_tasks"
  on public.fp_tasks for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated can read fp_messages" on public.fp_messages;
create policy "Authenticated can read fp_messages"
  on public.fp_messages for select to authenticated using (true);
drop policy if exists "Authenticated can manage fp_messages" on public.fp_messages;
create policy "Authenticated can manage fp_messages"
  on public.fp_messages for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated can read fp_shopping" on public.fp_shopping;
create policy "Authenticated can read fp_shopping"
  on public.fp_shopping for select to authenticated using (true);
drop policy if exists "Authenticated can manage fp_shopping" on public.fp_shopping;
create policy "Authenticated can manage fp_shopping"
  on public.fp_shopping for all to authenticated using (true) with check (true);

insert into public.fp_lists (name, emoji, display_order) values
  ('Home: daily living', '🏠', 1),
  ('Home: garden', '🌱', 2),
  ('Home: repair', '🔧', 3),
  ('Work', '💼', 4),
  ('Children', '🧒', 5),
  ('Purchases', '🛍️', 6),
  ('Gifts', '🎁', 7)
on conflict (name) do nothing;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
  ('family-priorities', 'fp_lists', 'table', 'owner', 'Family Priorities (03 Projects/Family Priorities): named lists a task can belong to, seeded with seven.', 'ShimmyCane/Index'),
  ('family-priorities', 'fp_tasks', 'table', 'owner', 'Family Priorities (03 Projects/Family Priorities): shared tasks for two partners, with owner, hand-over state, priority, dates and sort key.', 'ShimmyCane/Index'),
  ('family-priorities', 'fp_messages', 'table', 'owner', 'Family Priorities (03 Projects/Family Priorities): the message thread under a task.', 'ShimmyCane/Index'),
  ('family-priorities', 'fp_shopping', 'table', 'owner', 'Family Priorities (03 Projects/Family Priorities): the shared shopping list with ticked items.', 'ShimmyCane/Index'),
  ('family-priorities', 'fp_touch_updated_at', 'function', 'owner', 'Family Priorities (03 Projects/Family Priorities): trigger function that keeps fp_tasks.updated_at current.', 'ShimmyCane/Index'),
  ('family-priorities', 'family_members', 'table', 'reads', 'Family Priorities (03 Projects/Family Priorities): reads the shared roster for owner names and the who-are-you setting.', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;

do $$
declare
  fails text[] := '{}'; n int; t text; fk_name text; fk_checked boolean := false;
  tbls text[] := array['fp_lists','fp_tasks','fp_messages','fp_shopping'];
  checks int := 0;
begin
  -- tables exist
  select count(*) into n from information_schema.tables where table_schema='public' and table_name = any(tbls);
  checks := checks + 1; if n <> 4 then fails := fails || ('tables=' || n); end if;
  -- RLS on
  select count(*) into n from pg_class where oid = any(array['public.fp_lists'::regclass,'public.fp_tasks'::regclass,'public.fp_messages'::regclass,'public.fp_shopping'::regclass]) and relrowsecurity;
  checks := checks + 1; if n <> 4 then fails := fails || ('rls=' || n); end if;
  -- anon has nothing, authenticated has full CRUD
  foreach t in array tbls loop
    checks := checks + 2;
    if has_table_privilege('anon','public.'||t,'select') or has_table_privilege('anon','public.'||t,'insert')
       or has_table_privilege('anon','public.'||t,'update') or has_table_privilege('anon','public.'||t,'delete') then fails := fails || ('anon_priv_' || t); end if;
    if not (has_table_privilege('authenticated','public.'||t,'select') and has_table_privilege('authenticated','public.'||t,'insert')
       and has_table_privilege('authenticated','public.'||t,'update') and has_table_privilege('authenticated','public.'||t,'delete')) then fails := fails || ('auth_priv_' || t); end if;
  end loop;
  -- policies: 2 per table, all to authenticated
  select count(*) into n from pg_policies where schemaname='public' and tablename = any(tbls) and roles = '{authenticated}';
  checks := checks + 1; if n <> 8 then fails := fails || ('policies=' || n); end if;
  -- seed
  select count(*) into n from public.fp_lists;
  checks := checks + 1; if n <> 7 then fails := fails || ('seed=' || n); end if;
  -- registry
  select count(*) into n from public.app_table_registry where app='family-priorities';
  checks := checks + 1; if n <> 6 then fails := fails || ('registry=' || n); end if;
  -- trigger exists
  select count(*) into n from pg_trigger where tgrelid='public.fp_tasks'::regclass and tgname='fp_tasks_touch_updated_at' and not tgisinternal;
  checks := checks + 1; if n <> 1 then fails := fails || ('trigger=' || n); end if;
  -- constraint rejections (each in its own sub-block; FK values come from the roster, no names hardcoded)
  select name into fk_name from public.family_members limit 1;
  if fk_name is not null then
    fk_checked := true;
    checks := checks + 1;
    begin
      insert into public.fp_tasks (title, owner, created_by, status) values ('t', fk_name, fk_name, 'bogus');
      fails := fails || 'status_check_accepted_bogus';
    exception when check_violation then null; end;
    checks := checks + 1;
    begin
      insert into public.fp_tasks (title, owner, created_by, priority) values ('t', fk_name, fk_name, 6);
      fails := fails || 'priority_check_accepted_6';
    exception when check_violation then null; end;
    checks := checks + 1;
    begin
      insert into public.fp_tasks (title, owner, created_by) values ('t', fk_name || '-no-such-member', fk_name);
      fails := fails || 'fk_accepted_unknown_owner';
    exception when foreign_key_violation then null; end;
    -- a valid task inserts, and updating it moves updated_at forward
    checks := checks + 1;
    declare tid uuid; u1 timestamptz; u2 timestamptz; begin
      insert into public.fp_tasks (title, owner, created_by, updated_at) values ('t', fk_name, fk_name, timestamp '2000-01-01') returning id into tid;
      update public.fp_tasks set title = 't2' where id = tid;
      select updated_at into u2 from public.fp_tasks where id = tid;
      if u2 <= timestamptz '2000-01-02' then fails := fails || 'updated_at_trigger'; end if;
    end;
  end if;
  if cardinality(fails) = 0 then
    raise exception 'FP TEST 001 PASS: checks=% fail=0 roster_checks=% (rolled back)', checks, fk_checked;
  else
    raise exception 'FP TEST 001 FAIL: checks=% fail=% [%] roster_checks=% (rolled back)', checks, cardinality(fails), array_to_string(fails, ', '), fk_checked;
  end if;
end $$;
rollback;
