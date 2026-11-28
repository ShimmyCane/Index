-- Read-only checks after 003_mm_techniques.sql: rls_on true; anon_select true; anon_insert false; 16 rows.
select c.relname as table_name, c.relrowsecurity as rls_on from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'mm_techniques';
select has_table_privilege('anon', 'public.mm_techniques', 'select') as anon_select, has_table_privilege('anon', 'public.mm_techniques', 'insert') as anon_insert;
select count(*) as techniques from public.mm_techniques;
