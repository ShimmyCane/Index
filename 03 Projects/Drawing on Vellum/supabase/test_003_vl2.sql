-- Security and rules test for 003_vl2.sql. Run it after 003 in one go; it ends in an error on purpose, so nothing stays.
-- "PASSED" in the message means every check held.
do $$
declare owner_id uuid; n int; t text; bad text := '';
begin
  select user_id into owner_id from public.platform_owners limit 1;
  if owner_id is null then raise exception 'no owner set'; end if;
  -- the owner writes; an older copy changes nothing; the owner cannot delete a row
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.vl2_sheets (id, project_id, name, updated_at) values ('test-s', 'test-p', 'second', now());
  update public.vl2_sheets set name = 'first', updated_at = now() - interval '1 day' where id = 'test-s';
  select count(*) into n from public.vl2_sheets where id = 'test-s' and name = 'second'; if n <> 1 then bad := bad || ' older-copy-won'; end if;
  insert into public.vl2_sheets (id, project_id, name, updated_at) values ('test-f', 'test-p', 'x', now() + interval '9 years');
  select count(*) into n from public.vl2_sheets where id = 'test-f' and updated_at <= now(); if n <> 1 then bad := bad || ' future-time-kept'; end if;
  begin delete from public.vl2_sheets where id = 'test-s'; bad := bad || ' owner-deleted-a-row'; exception when insufficient_privilege then null; end;
  -- someone else signed in sees and writes nothing, in every table
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  foreach t in array array['vl2_projects', 'vl2_sheets', 'vl2_items', 'vl2_ops', 'vl2_words', 'vl2_media', 'vl2_notes', 'vl2_usage', 'vl2_key_profiles'] loop
    execute format('select count(*) from public.%I', t) into n; if n <> 0 then bad := bad || ' stranger-reads-' || t; end if;
  end loop;
  begin insert into public.vl2_sheets (id, project_id) values ('test-x', 'test-p'); bad := bad || ' stranger-wrote'; exception when insufficient_privilege then null; end;
  -- a visitor who is not signed in is refused outright
  reset role; set local role anon;
  foreach t in array array['vl2_projects', 'vl2_sheets', 'vl2_items', 'vl2_ops', 'vl2_words', 'vl2_media', 'vl2_notes', 'vl2_usage', 'vl2_key_profiles'] loop
    begin execute format('select count(*) from public.%I', t) into n; bad := bad || ' anon-reads-' || t; exception when insufficient_privilege then null; end;
  end loop;
  reset role;
  if bad <> '' then raise exception 'FAILED:%', bad; end if;
  raise exception 'PASSED (rolled back)';
end $$;
