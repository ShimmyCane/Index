-- Read-only check after 004. One row; expected: links=members, pk_ok=true.
select
  (select count(*) from public.ec_members) as links,
  (select count(*) from public.family_members) as members,
  (select count(*) = 2 from pg_constraint where conrelid = 'public.ec_members'::regclass and contype = 'p' and conname = 'ec_members_pkey') as pk_ok;
