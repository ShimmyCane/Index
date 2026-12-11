-- Read-only check after 003. One row; expected: rls=2, policies=2, bucket_private=true, registry=2, anon_blocked=true.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname='public' and c.relname in ('ec_work','ec_milestones') and c.relrowsecurity) as rls,
  (select count(*) from pg_policies where schemaname='public' and tablename in ('ec_work','ec_milestones') and policyname like 'ec family login%') as policies,
  (select exists (select 1 from storage.buckets where id='ec-work' and public=false)) as bucket_private,
  (select count(*) from public.app_table_registry where app='english-class' and object_name in ('ec_work','ec_milestones')) as registry,
  (not has_table_privilege('anon','public.ec_work','select') and not has_table_privilege('anon','public.ec_milestones','select')) as anon_blocked;
