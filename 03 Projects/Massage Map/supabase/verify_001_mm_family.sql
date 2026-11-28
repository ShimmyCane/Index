-- Read-only checks after 001_mm_family.sql. Expected: three rows with rls_on true; anon_select false for each;
-- four registry rows; nothing missing from the registry; the policies listed (9 on the three tables plus 1 on members).
select c.relname as table_name, c.relrowsecurity as rls_on
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('mm_members', 'mm_choices', 'mm_feedback');
select t.table_name, has_table_privilege('anon', 'public.' || t.table_name, 'select') as anon_select
from (values ('mm_members'), ('mm_choices'), ('mm_feedback')) as t(table_name) order by 1;
select app, object_name, object_type, access from public.app_table_registry where app = 'massage-map' order by object_name;
select object_name from public.app_table_unregistered where object_name like 'mm\_%';
select tablename, policyname, cmd from pg_policies where schemaname = 'public' and tablename in ('mm_members', 'mm_choices', 'mm_feedback') order by tablename, policyname;
