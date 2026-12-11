-- Read-only check after 002. One row; expected: rls=8, ec_policies=8, family_policies=7, own_policies=0, registry=8.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname like 'ec\_%' and c.relkind = 'r' and c.relrowsecurity) as rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'ec\_%') as ec_policies,
  (select count(*) from pg_policies where schemaname = 'public' and policyname like 'ec family login%') as family_policies,
  (select count(*) from pg_policies where schemaname = 'public' and policyname like '%own rows%') as own_policies,
  (select count(*) from public.app_table_registry where app = 'english-class') as registry;
