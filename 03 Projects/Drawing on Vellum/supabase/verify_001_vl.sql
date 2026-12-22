-- Read only. After 001_vl.sql.
select
  (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname like 'vl\_%' and relkind = 'r' and relrowsecurity) as tables_with_rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'vl\_%') as table_policies,
  (select count(*) from pg_policies where schemaname = 'storage' and policyname = 'vl media owner only') as storage_policies,
  (select count(*) from information_schema.role_table_grants where table_schema = 'public' and table_name like 'vl\_%' and grantee = 'anon') as anon_grants,
  (select public from storage.buckets where id = 'vl-media') as bucket_public,
  (select count(*) from public.table_index where project = 'Drawing on Vellum') as table_index_rows,
  (select count(*) from public.app_table_registry where app = 'drawing-on-vellum') as registry_rows;
