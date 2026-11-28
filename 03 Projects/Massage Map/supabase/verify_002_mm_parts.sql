-- Read-only checks after 002_mm_parts.sql. Expected: rls_on true; anon_select true; anon_insert false;
-- the registry row present; the names count at least 40.
select c.relname as table_name, c.relrowsecurity as rls_on
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'mm_parts';
select has_table_privilege('anon', 'public.mm_parts', 'select') as anon_select,
       has_table_privilege('anon', 'public.mm_parts', 'insert') as anon_insert;
select count(*) as names from public.mm_parts;
select app, object_name from public.app_table_registry where object_name = 'mm_parts';
