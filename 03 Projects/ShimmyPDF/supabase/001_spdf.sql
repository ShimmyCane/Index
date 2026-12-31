-- ShimmyPDF: share links and live markup. Architecture project (xabgankckrcuhcgdolrg). Re-runnable.
-- Needs public.platform_is_owner() and public.table_index (both already there).
--
-- Sign-ups on this project are open, so "authenticated" means nothing: the tables and the bucket are for the owner only.
-- A visitor has no account and no table access. They only call, with a link's long random token:
--   spdf_push / spdf_pull   (security definer)  a live link's batches of changes
--   function spdf-file -> spdf_file_open        (service role only) the file's parts
begin;

create table if not exists public.spdf_shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{40,80}$'),
  doc_id text not null check (length(doc_id) between 1 and 80),
  name text not null default '' check (length(name) <= 200),
  label text not null default '' check (length(label) <= 80),
  mode text not null check (mode in ('view', 'edit')),
  paths text[] not null check (cardinality(paths) between 1 and 12),
  bytes bigint not null default 0 check (bytes between 0 and 210000000),
  opens integer not null default 0,
  last_opened_at timestamptz,
  open_window timestamptz not null default now(),
  open_calls integer not null default 0,
  push_window timestamptz not null default now(),
  push_calls integer not null default 0,
  ops_count integer not null default 0,
  ops_bytes bigint not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
-- batch is json, not jsonb: it keeps the order of the keys, which the page compares when undoing.
create table if not exists public.spdf_ops (
  seq bigint generated always as identity primary key,
  share_id uuid not null references public.spdf_shares (id) on delete cascade,
  batch_id text not null check (length(batch_id) between 1 and 60),
  batch json not null,
  bytes integer not null,
  created_at timestamptz not null default now(),
  unique (share_id, batch_id)
);
create index if not exists spdf_ops_share_idx on public.spdf_ops (share_id, seq);
create index if not exists spdf_shares_doc_idx on public.spdf_shares (doc_id, created_at);

alter table public.spdf_shares enable row level security;
alter table public.spdf_ops enable row level security;
revoke all on public.spdf_shares, public.spdf_ops from anon;
revoke truncate, references, trigger on public.spdf_shares, public.spdf_ops from authenticated;
grant select, insert, update, delete on public.spdf_shares, public.spdf_ops to authenticated;
drop policy if exists "spdf owner only" on public.spdf_shares;
create policy "spdf owner only" on public.spdf_shares for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));
drop policy if exists "spdf owner only" on public.spdf_ops;
create policy "spdf owner only" on public.spdf_ops for all to authenticated
  using ((select public.platform_is_owner())) with check ((select public.platform_is_owner()));

-- Changes from one window of a live link.
-- Limits: 50 batches and 2 MB a call, 512 KB a batch, 120 calls a minute, 20000 batches and 50 MB a link.
-- The row lock makes one push at a time per link, so seq is also the order in which batches become visible.
create or replace function public.spdf_push(p_token text, p_batches json) returns json
language plpgsql security definer set search_path = '' as $$
declare
  s public.spdf_shares%rowtype;
  owner boolean;
  item json;
  b jsonb;
  c jsonb;
  bad text;
  size integer;
  n integer := 0;
  total bigint := 0;
  accepted jsonb := '[]'::jsonb;
  rejected jsonb := '[]'::jsonb;
begin
  if p_token is null or length(p_token) not between 40 and 80 then return json_build_object('ok', false, 'error', 'gone'); end if;
  if p_batches is null or json_typeof(p_batches) <> 'array' or octet_length(p_batches::text) > 2097152 then
    return json_build_object('ok', false, 'error', 'size');
  end if;
  if json_array_length(p_batches) > 50 then return json_build_object('ok', false, 'error', 'size'); end if;
  select * into s from public.spdf_shares where token = p_token for update;
  if not found or s.revoked_at is not null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if s.mode <> 'edit' then return json_build_object('ok', false, 'error', 'view'); end if;
  if s.push_window < now() - interval '1 minute' then s.push_window := now(); s.push_calls := 0; end if;
  if s.push_calls >= 120 then return json_build_object('ok', false, 'error', 'rate'); end if;
  owner := coalesce(public.platform_is_owner(), false);

  for item in select value from json_array_elements(p_batches) loop
    b := item::jsonb;
    size := octet_length(item::text);
    bad := null;
    if jsonb_typeof(b) <> 'object' or jsonb_typeof(b -> 'id') is distinct from 'string' or jsonb_typeof(b -> 'changes') is distinct from 'array' then
      bad := 'shape';
    elsif length(b ->> 'id') not between 1 and 60 or length(coalesce(b ->> 'by', '')) > 60 or b ? 'base' then
      bad := 'shape';
    elsif size > 524288 or jsonb_array_length(b -> 'changes') > 2000 then
      bad := 'size';
    else
      for c in select value from jsonb_array_elements(b -> 'changes') loop
        if jsonb_typeof(c) <> 'object' or coalesce(c ->> 'k', '') !~ '^(mk|page|meta):.{1,80}$' or not (c ? 'v') then
          bad := 'shape';
        elsif not owner and (c ->> 'k') like 'page:%' then
          -- A visitor may set the scales of a page (measuring needs it), never add, remove or change pages.
          -- "prev" comes from the visitor, so this stops mistakes, not a forger who holds the live link.
          if jsonb_typeof(c -> 'v') is distinct from 'object' or jsonb_typeof(c -> 'prev') is distinct from 'object' then
            bad := 'forbidden';
          elsif ((c -> 'v') - 'scales') <> ((c -> 'prev') - 'scales') then
            bad := 'forbidden';
          end if;
        end if;
        exit when bad is not null;
      end loop;
    end if;

    if bad is null and not exists (select 1 from public.spdf_ops o where o.share_id = s.id and o.batch_id = b ->> 'id') then
      if s.ops_count + n >= 20000 or s.ops_bytes + total + size > 52428800 then
        bad := 'full';
      else
        insert into public.spdf_ops (share_id, batch_id, batch, bytes) values (s.id, b ->> 'id', item, size);
        n := n + 1;
        total := total + size;
      end if;
    end if;
    if bad is null then
      accepted := accepted || jsonb_build_array(b -> 'id');
    else
      rejected := rejected || jsonb_build_array(jsonb_build_object('id', b -> 'id', 'error', bad));
    end if;
  end loop;

  update public.spdf_shares set push_window = s.push_window, push_calls = s.push_calls + 1,
    ops_count = s.ops_count + n, ops_bytes = s.ops_bytes + total where id = s.id;
  return json_build_object('ok', true, 'accepted', accepted, 'rejected', rejected);
end;
$$;

-- What happened on a link after a given number, in order: 100 batches or about 4 MB at a time.
create or replace function public.spdf_pull(p_token text, p_after bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.spdf_shares%rowtype;
  ops json;
  last bigint;
begin
  select * into s from public.spdf_shares where token = p_token and revoked_at is null;
  if not found then return json_build_object('ok', false, 'error', 'gone'); end if;
  select json_agg(json_build_object('seq', t.seq, 'batch', t.batch) order by t.seq), max(t.seq) into ops, last
  from (
    select q.seq, q.batch, sum(q.bytes) over (order by q.seq) - q.bytes as before
    from (select o.seq, o.batch, o.bytes from public.spdf_ops o
          where o.share_id = s.id and o.seq > coalesce(p_after, 0) order by o.seq limit 100) q
  ) t
  where t.before < 4194304;
  return json_build_object('ok', true, 'mode', s.mode, 'ops', coalesce(ops, '[]'::json),
    'more', exists (select 1 from public.spdf_ops o where o.share_id = s.id and o.seq > last));
end;
$$;

-- One visit: counted, and the parts' places given, only while the link is live. At most 60 a minute a link.
create or replace function public.spdf_file_open(p_token text) returns table (name text, mode text, paths text[])
language sql security definer set search_path = '' as $$
  update public.spdf_shares s set
    opens = s.opens + 1,
    last_opened_at = now(),
    open_window = case when s.open_window < now() - interval '1 minute' then now() else s.open_window end,
    open_calls = case when s.open_window < now() - interval '1 minute' then 1 else s.open_calls + 1 end
  where s.token = p_token and s.revoked_at is null
    and (s.open_window < now() - interval '1 minute' or s.open_calls < 60)
  returning s.name, s.mode, s.paths;
$$;

revoke execute on function public.spdf_push(text, json) from public;
revoke execute on function public.spdf_pull(text, bigint) from public;
revoke execute on function public.spdf_file_open(text) from public, anon, authenticated;
grant execute on function public.spdf_push(text, json) to anon, authenticated;
grant execute on function public.spdf_pull(text, bigint) to anon, authenticated;
grant execute on function public.spdf_file_open(text) to service_role;

-- The private bucket. Visitors get parts only through short-lived addresses made by the function spdf-file.
insert into storage.buckets (id, name, public, file_size_limit) values ('spdf-files', 'spdf-files', false, 40000000)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "spdf owner files" on storage.objects;
create policy "spdf owner files" on storage.objects for all to authenticated
  using (bucket_id = 'spdf-files' and (select public.platform_is_owner()))
  with check (bucket_id = 'spdf-files' and (select public.platform_is_owner()));

insert into public.table_index (table_name, project, purpose) values
  ('spdf_shares', 'ShimmyPDF', 'Share links: token, view or live markup, file parts in bucket spdf-files, opens, revoked'),
  ('spdf_ops', 'ShimmyPDF', 'Batches of changes made on a live markup link, in order')
on conflict (table_name) do update set project = excluded.project, purpose = excluded.purpose;

-- The Architecture project may have no app_table_registry (04 AI/Supabase/brief.md): rows are added where it exists.
do $$
begin
  if to_regclass('public.app_table_registry') is null then
    raise notice 'no app_table_registry here: registry rows skipped';
    return;
  end if;
  insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
    ('shimmypdf', 'spdf_shares', 'table', 'owner', 'ShimmyPDF: share links; owns the private bucket spdf-files', 'ShimmyCane/Index'),
    ('shimmypdf', 'spdf_ops', 'table', 'owner', 'ShimmyPDF: batches of changes on live markup links', 'ShimmyCane/Index'),
    ('shimmypdf', 'spdf_push', 'function', 'owner', 'ShimmyPDF: a live link token adds batches (anon)', 'ShimmyCane/Index'),
    ('shimmypdf', 'spdf_pull', 'function', 'owner', 'ShimmyPDF: a link token reads batches (anon)', 'ShimmyCane/Index'),
    ('shimmypdf', 'spdf_file_open', 'function', 'owner', 'ShimmyPDF: a link token opens the file (service role, via spdf-file)', 'ShimmyCane/Index')
  on conflict (app, object_name) do nothing;
end $$;

commit;
