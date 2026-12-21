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
