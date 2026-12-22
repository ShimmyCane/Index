-- Access checks for 001_mc_tutor.sql. Run after the migration, on empty tables or full ones: everything is rolled back.
-- Ends by raising 'RESULT: ...' so nothing persists. Made-up rows only.
do $$
declare
  owner_id uuid; p uuid; q uuid; ok int := 0; bad text := ''; n int; t text;
  app  text[] := array['mc_profiles','mc_topics','mc_profile_topics','mc_rooms','mc_room_topics','mc_capstones','mc_prompts','mc_responses'];
  tutor text[] := array['mc_observations','mc_plans','mc_rules','mc_runs'];
begin
  select user_id into owner_id from public.family_user_roles limit 1;
  insert into public.mc_profiles (kind, display_name) values ('family', 'zz-test-family') returning id into p;
  insert into public.mc_topics (id, name, area) values ('zz-test-topic', 'Test topic', 'nature');
  insert into public.mc_prompts (profile_id, topic_id, body) values (p, 'zz-test-topic', 'Test?') returning id into q;
  insert into public.mc_observations (profile_id, kind, statement, basis, confidence, source) values (p, 'interest', 'test', 'inferred', 'guess', 'test');

  -- 1. bad values are refused
  begin insert into public.mc_topics (id, name, area) values ('Bad Id', 'x', 'nature'); bad := bad || ' bad-id'; exception when check_violation then ok := ok + 1; end;
  begin insert into public.mc_profile_topics (profile_id, topic_id, interest) values (p, 'zz-test-topic', 9); bad := bad || ' interest-9'; exception when check_violation then ok := ok + 1; end;
  begin insert into public.mc_profiles (kind, display_name) values ('person', 'zz-no-link'); bad := bad || ' person-without-link'; exception when check_violation then ok := ok + 1; end;

  -- 2. anon reads nothing at all
  foreach t in array app || tutor loop
    begin set local role anon; execute format('select count(*) from public.%I', t) into n; reset role; bad := bad || ' anon:' || t;
    exception when insufficient_privilege then ok := ok + 1; end;
  end loop;
  reset role;

  -- 3. a signed-in account with no family role sees no rows
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  foreach t in array app loop
    set local role authenticated; execute format('select count(*) from public.%I', t) into n; reset role;
    if n = 0 then ok := ok + 1; else bad := bad || ' stranger:' || t; end if;
  end loop;

  -- 4. the family login reads the app layer and answers a prompt, but never the tutor layer
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  set local role authenticated; select count(*) into n from public.mc_profiles; reset role;
  if n >= 1 then ok := ok + 1; else bad := bad || ' family-cannot-read'; end if;
  set local role authenticated; insert into public.mc_responses (prompt_id, answer) values (q, 'yes'); update public.mc_prompts set status = 'answered' where id = q; reset role; ok := ok + 1;
  begin set local role authenticated; update public.mc_prompts set body = 'changed' where id = q; reset role; bad := bad || ' prompt-body-writable'; exception when insufficient_privilege then ok := ok + 1; end;
  begin set local role authenticated; update public.mc_profiles set about = 'changed' where id = p; reset role; bad := bad || ' profile-writable'; exception when insufficient_privilege then ok := ok + 1; end;
  foreach t in array tutor loop
    begin set local role authenticated; execute format('select count(*) from public.%I', t) into n; reset role; bad := bad || ' family-login:' || t;
    exception when insufficient_privilege then ok := ok + 1; end;
  end loop;
  reset role;
  raise exception 'RESULT: % checks passed; failed:%', ok, case when bad = '' then ' none' else bad end;
end $$;
