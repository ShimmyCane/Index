-- Read-only check after the migration. One row; expected: rls=8, ec_policies=8, registry=8, anon_blocked=true.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname like 'ec\_%' and c.relkind = 'r' and c.relrowsecurity) as rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'ec\_%') as ec_policies,
  (select count(*) from public.app_table_registry where app = 'english-class') as registry,
  (not has_table_privilege('anon', 'public.ec_profile', 'select')) as anon_blocked,
  (select count(*) from public.app_table_registry where app = 'english-class' and object_type = 'table') as registry_tables;
