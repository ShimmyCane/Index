-- Security and rules test for 001_spdf.sql. Run AFTER 001, or paste 001 (without its begin/commit) between "begin" and
-- the "do" block to rehearse both. Everything is rolled back. Expected: every row of the final select has passed = true.
begin;
create temp table spdf_checks (n serial, name text, passed boolean) on commit drop;

do $$
declare
  owner_id uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  share uuid := gen_random_uuid();
  tok text := repeat('t', 43);
  vtok text := repeat('v', 43);
  names text[] := '{}';
  oks boolean[] := '{}';
  r json;
  n int;
  batch json := '[{"id":"b1","by":"Ann","at":"2026-01-01","changes":[{"k":"mk:m1","v":{"id":"m1","z":1},"prev":null}]}]';
  page_add json := '[{"id":"b2","by":"Ann","changes":[{"k":"page:p9","v":{"id":"p9"},"prev":null}]}]';
  page_scale json := '[{"id":"b3","by":"Ann","changes":[{"k":"page:p1","v":{"id":"p1","scales":[1]},"prev":{"id":"p1"}}]}]';
begin
  insert into public.platform_owners (user_id, note) values (owner_id, 'test');

  -- the owner
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.spdf_shares (id, token, doc_id, mode, paths) values (share, tok, 'd1', 'edit', array['shares/test/000.part']);
  insert into public.spdf_shares (token, doc_id, mode, paths) values (vtok, 'd1', 'view', array['shares/test2/000.part']);
  select count(*) into n from public.spdf_shares where doc_id = 'd1';
  names := names || 'owner makes and reads links'::text; oks := oks || (n = 2);
  begin perform public.spdf_file_open(tok); names := names || 'owner cannot run file_open'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'owner cannot run file_open'::text; oks := oks || true; end;

  -- a signed-in stranger (sign-ups are open)
  perform set_config('request.jwt.claims', json_build_object('sub', stranger, 'role', 'authenticated')::text, true);
  select count(*) into n from public.spdf_shares;
  names := names || 'stranger reads no links'::text; oks := oks || (n = 0);
  update public.spdf_shares set label = 'x'; get diagnostics n = row_count;
  names := names || 'stranger changes no links'::text; oks := oks || (n = 0);
  begin insert into public.spdf_shares (token, doc_id, mode, paths) values (repeat('s', 43), 'd', 'view', array['a']);
    names := names || 'stranger cannot make a link'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'stranger cannot make a link'::text; oks := oks || true; end;
  begin insert into storage.objects (bucket_id, name) values ('spdf-files', 'shares/test/x');
    names := names || 'stranger cannot write the bucket'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'stranger cannot write the bucket'::text; oks := oks || true; end;

  -- nobody at all
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin select count(*) into n from public.spdf_shares; names := names || 'anon cannot read links'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'anon cannot read links'::text; oks := oks || true; end;
  begin select count(*) into n from public.spdf_ops; names := names || 'anon cannot read ops'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'anon cannot read ops'::text; oks := oks || true; end;
  begin perform public.spdf_file_open(tok); names := names || 'anon cannot run file_open'::text; oks := oks || false;
  exception when insufficient_privilege then names := names || 'anon cannot run file_open'::text; oks := oks || true; end;

  r := public.spdf_push(tok, batch);
  names := names || 'live link takes a batch'::text; oks := oks || (json_array_length(r -> 'accepted') = 1);
  r := public.spdf_push(tok, batch);
  names := names || 'the same batch again is accepted once'::text; oks := oks || (json_array_length(r -> 'accepted') = 1);
  r := public.spdf_pull(tok, 0);
  names := names || 'pull gives it back once'::text; oks := oks || (json_array_length(r -> 'ops') = 1 and r -> 'ops' -> 0 -> 'batch' ->> 'id' = 'b1');
  r := public.spdf_push(tok, page_add);
  names := names || 'visitor cannot add a page'::text; oks := oks || (r -> 'rejected' -> 0 ->> 'error' = 'forbidden');
  r := public.spdf_push(tok, page_scale);
  names := names || 'visitor may set a scale'::text; oks := oks || (json_array_length(r -> 'accepted') = 1);
  r := public.spdf_push(vtok, batch);
  names := names || 'view link takes nothing'::text; oks := oks || (r ->> 'error' = 'view');
  r := public.spdf_push(repeat('x', 43), batch);
  names := names || 'wrong token pushes nothing'::text; oks := oks || (r ->> 'error' = 'gone');
  r := public.spdf_pull(repeat('x', 43), 0);
  names := names || 'wrong token pulls nothing'::text; oks := oks || (r ->> 'error' = 'gone');
  r := public.spdf_push(tok, json_build_array(json_build_object('id', 'big', 'changes', json_build_array(json_build_object('k', 'mk:b', 'v', repeat('a', 600000))))));
  names := names || 'a batch over 512 KB is refused'::text; oks := oks || (r -> 'rejected' -> 0 ->> 'error' = 'size');

  reset role;
  update public.spdf_shares set push_calls = 120, push_window = now() where id = share;
  set local role anon;
  r := public.spdf_push(tok, batch);
  names := names || 'the 121st push in a minute is refused'::text; oks := oks || (r ->> 'error' = 'rate');

  reset role; set local role service_role;
  select count(*) into n from public.spdf_file_open(tok);
  names := names || 'service role opens a live link'::text; oks := oks || (n = 1);

  reset role;
  update public.spdf_shares set revoked_at = now(), push_calls = 0 where id = share;
  set local role service_role;
  select count(*) into n from public.spdf_file_open(tok);
  names := names || 'revoked link opens nothing'::text; oks := oks || (n = 0);
  reset role; set local role anon;
  r := public.spdf_push(tok, batch);
  names := names || 'revoked link takes nothing'::text; oks := oks || (r ->> 'error' = 'gone');
  r := public.spdf_pull(tok, 0);
  names := names || 'revoked link gives nothing'::text; oks := oks || (r ->> 'error' = 'gone');
  reset role;

  insert into spdf_checks (name, passed) select * from unnest(names, oks);
  insert into spdf_checks (name, passed)
  select 'row level security is on', bool_and(c.relrowsecurity) and count(*) = 2 from pg_class c where c.oid in ('public.spdf_shares'::regclass, 'public.spdf_ops'::regclass);
  insert into spdf_checks (name, passed) select 'bucket is private', exists (select 1 from storage.buckets where id = 'spdf-files' and not public);
  insert into spdf_checks (name, passed) select 'table_index has both rows', count(*) = 2 from public.table_index where table_name in ('spdf_shares', 'spdf_ops');
  -- Other policies on storage.objects that could also reach this bucket (they are OR-ed): read any that are listed.
  insert into spdf_checks (name, passed)
  select 'no other storage policy without a bucket test: ' || coalesce(string_agg(policyname, ', '), 'none'), count(*) = 0
  from pg_policies where schemaname = 'storage' and tablename = 'objects' and coalesce(qual, '') || coalesce(with_check, '') not like '%bucket_id%';
end $$;

select name, passed from spdf_checks order by n;
rollback;
