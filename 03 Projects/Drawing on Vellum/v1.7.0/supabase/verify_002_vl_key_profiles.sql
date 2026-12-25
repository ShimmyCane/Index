-- Read only. After 002_vl_key_profiles.sql.
select
  (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname = 'vl_key_profiles' and relrowsecurity) as table_with_rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'vl_key_profiles') as table_policies,
  (select count(*) from information_schema.role_table_grants where table_schema = 'public' and table_name = 'vl_key_profiles' and grantee = 'anon') as anon_grants,
  (select count(*) from public.table_index where table_name = 'vl_key_profiles') as table_index_rows,
  (select count(*) from public.app_table_registry where app = 'drawing-on-vellum' and object_name = 'vl_key_profiles') as registry_rows;
