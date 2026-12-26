-- Rolled-back test for 002. Always ends in an exception, so nothing stays. Expected: RESULT: 8 of 8
do $$
declare owner_id uuid; n int; ok int := 0;
begin
  select user_id into owner_id from public.family_user_roles where role = 'owner' limit 1;
  insert into public.ccr_articles (id, title, source_text, source_hash) values ('test-row', 't', 'x', repeat('a', 64));

  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',owner_id)::text, true);
  set local role authenticated;
  insert into public.ccr_voice_notes (id, article_id, paragraph_id, sentence_id, start_at, quote, source) values ('v-test-0001', 'test-row', 'p01', 'p01s1', 0, 'x', 'sound');
  select count(*) into n from public.ccr_voice_notes where id = 'v-test-0001'; if n = 1 then ok := ok + 1; end if;                    -- 1 owner adds and reads
  update public.ccr_voice_notes set transcript = 'words', transcript_by = 'person' where id = 'v-test-0001'; get diagnostics n = row_count; if n = 1 then ok := ok + 1; end if; -- 2
  begin insert into public.ccr_voice_notes (id, article_id, paragraph_id, start_at, source) values ('v-test-0002', 'test-row', 'p01', 3, 'sound'); exception when check_violation then ok := ok + 1; end; -- 3 a word needs its sentence
  begin insert into public.ccr_voice_notes (id, article_id, paragraph_id, source, storage_path) values ('v-test-0003', 'test-row', 'p01', 'sound', '../other/file.exe'); exception when check_violation then ok := ok + 1; end; -- 4 bad path
  insert into storage.objects (bucket_id, name) values ('ccr-voice', 'test-row/v-test-0001.m4a'); ok := ok + 1;                       -- 5 owner may store sound
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000002"}', true);
  set local role authenticated;
  select (select count(*) from public.ccr_voice_notes) + (select count(*) from storage.objects where bucket_id = 'ccr-voice') into n; if n = 0 then ok := ok + 1; end if; -- 6 stranger sees nothing
  begin insert into storage.objects (bucket_id, name) values ('ccr-voice', 'test-row/v-test-0009.m4a'); exception when insufficient_privilege then ok := ok + 1; end;     -- 7
  reset role;
  set local role anon;
  begin select count(*) into n from public.ccr_voice_notes; exception when insufficient_privilege then ok := ok + 1; end;              -- 8 not signed in: refused
  reset role;
  raise exception 'RESULT: % of 8', ok;
end $$;
