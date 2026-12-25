-- Rolled-back test: paste after the migration text, or run on its own once the tables exist.
-- It always ends in an exception, so nothing stays. Expected: RESULT: 9 of 9
do $$
declare owner_id uuid; n int; ok int := 0; h text := repeat('a', 64);
begin
  select user_id into owner_id from public.family_user_roles where role = 'owner' limit 1;

  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',owner_id)::text, true);
  set local role authenticated;
  insert into public.ccr_articles (id, title, source_text, source_hash) values ('test-row', 't', 'x', h);
  select count(*) into n from public.ccr_articles where id = 'test-row'; if n = 1 then ok := ok + 1; end if;           -- 1 owner adds and reads
  update public.ccr_articles set title = 't2' where id = 'test-row'; get diagnostics n = row_count; if n = 1 then ok := ok + 1; end if; -- 2 owner renames
  begin update public.ccr_articles set source_text = 'y' where id = 'test-row'; exception when insufficient_privilege then ok := ok + 1; end; -- 3 original is locked
  begin delete from public.ccr_articles where id = 'test-row'; exception when insufficient_privilege then ok := ok + 1; end;               -- 4 no delete
  insert into public.ccr_checks (article_id, sentence_id, start_at, word, verdict) values ('test-row', 'p01s1', 0, 'x', 'ok');
  begin insert into public.ccr_checks (article_id, sentence_id, start_at, word, verdict) values ('test-row', 'bad id', 0, 'x', 'ok'); exception when check_violation then ok := ok + 1; end; -- 5 bad id refused
  reset role;

  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000002"}', true);
  set local role authenticated;
  select count(*) into n from public.ccr_articles; if n = 0 then ok := ok + 1; end if;                                   -- 6 a signed-in stranger sees nothing
  select count(*) into n from public.ccr_checks;   if n = 0 then ok := ok + 1; end if;                                   -- 7
  begin insert into public.ccr_articles (id, title, source_text, source_hash) values ('stranger', 't', 'x', h); exception when insufficient_privilege then ok := ok + 1; end; -- 8
  reset role;

  set local role anon;
  begin select count(*) into n from public.ccr_articles; exception when insufficient_privilege then ok := ok + 1; end;     -- 9 not signed in: refused
  reset role;
  raise exception 'RESULT: % of 9', ok;
end $$;
