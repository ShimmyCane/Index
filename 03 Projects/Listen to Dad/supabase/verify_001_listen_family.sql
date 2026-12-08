-- Read-only check after the migration. One row; expected: rls=3, listen_policies=4, storage_policies=2, bucket_private=1, unique_clips=1, registry=3.
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname in ('listen_members','listen_sayings','listen_clips') and c.relrowsecurity) as rls,
  (select count(*) from pg_policies where schemaname = 'public' and tablename like 'listen\_%') as listen_policies,
  (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'listen clips%') as storage_policies,
  (select count(*) from storage.buckets where id = 'listen-clips' and public = false) as bucket_private,
  (select count(*) from pg_constraint where conrelid = 'public.listen_clips'::regclass and contype = 'u') as unique_clips,
  (select count(*) from public.app_table_registry where app = 'listen-to-dad') as registry;
