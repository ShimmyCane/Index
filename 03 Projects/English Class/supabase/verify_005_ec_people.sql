-- Read-only check after 005. One row; expected: profile_cols=2, people_rows=members, anon_blocked=true.
select
  (select count(*) from information_schema.columns where table_schema='public' and table_name='ec_profile' and column_name in ('age','band')) as profile_cols,
  (select count(*) from public.ec_people) as people_rows,
  (select count(*) from public.family_members) as members,
  (not has_table_privilege('anon', 'public.ec_people', 'select')) as anon_blocked;
