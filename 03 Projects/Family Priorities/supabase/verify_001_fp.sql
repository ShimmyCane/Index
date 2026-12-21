-- Read-only check after 001_fp.sql. One row.
-- Expected: lists=7, all rls_* true, policies_* = 2, anon_blocked=true, registry_rows=6, unregistered_fp is empty.
select
  (select count(*) from public.fp_lists) as lists,
  (select count(*) from public.fp_tasks) as tasks,
  (select count(*) from public.fp_messages) as messages,
  (select count(*) from public.fp_shopping) as shopping,
  (select relrowsecurity from pg_class where oid = 'public.fp_lists'::regclass) as rls_lists,
  (select relrowsecurity from pg_class where oid = 'public.fp_tasks'::regclass) as rls_tasks,
  (select relrowsecurity from pg_class where oid = 'public.fp_messages'::regclass) as rls_messages,
  (select relrowsecurity from pg_class where oid = 'public.fp_shopping'::regclass) as rls_shopping,
  (select count(*) from pg_policies where schemaname='public' and tablename='fp_lists') as policies_lists,
  (select count(*) from pg_policies where schemaname='public' and tablename='fp_tasks') as policies_tasks,
  (select count(*) from pg_policies where schemaname='public' and tablename='fp_messages') as policies_messages,
  (select count(*) from pg_policies where schemaname='public' and tablename='fp_shopping') as policies_shopping,
  (not (has_table_privilege('anon','public.fp_lists','select') or has_table_privilege('anon','public.fp_tasks','select')
     or has_table_privilege('anon','public.fp_messages','select') or has_table_privilege('anon','public.fp_shopping','select'))) as anon_blocked,
  (select count(*) from public.app_table_registry where app = 'family-priorities') as registry_rows,
  coalesce((select string_agg(object_name, ', ') from public.app_table_unregistered where object_name like 'fp\_%'), '') as unregistered_fp;
