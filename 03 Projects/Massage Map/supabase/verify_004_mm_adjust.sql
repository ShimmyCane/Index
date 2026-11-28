-- Read-only checks after 004_mm_adjust.sql. Expected: rls_on true; anon_select false; the registry row present.
select c.relname, c.relrowsecurity as rls_on from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'mm_adjust';
select has_table_privilege('anon', 'public.mm_adjust', 'select') as anon_select,
       has_table_privilege('authenticated', 'public.mm_adjust', 'insert') as auth_insert;
select count(*) as adjustments from public.mm_adjust;
select app, object_name from public.app_table_registry where object_name = 'mm_adjust';
