-- Rolled-back test for 005_ec_people.sql. Expected: EC TEST 005 PASS.
begin;
alter table public.ec_profile add column if not exists age integer check (age between 3 and 120);
alter table public.ec_profile add column if not exists band text check (band in ('little', 'early', 'older', 'adult'));
create or replace view public.ec_people with (security_invoker = true) as
  select f.id as member_id, f.name, f.role, f.display_order, p.age, p.band, p.stated_goals
  from public.family_members f left join public.ec_profile p on p.member_id = f.id;
revoke all on public.ec_people from anon;
grant select on public.ec_people to authenticated;
do $$
declare ok boolean; cols int; anon_ok boolean; auth_ok boolean;
begin
  select count(*) into cols from information_schema.columns where table_schema='public' and table_name='ec_profile' and column_name in ('age','band');
  anon_ok := has_table_privilege('anon', 'public.ec_people', 'select');
  auth_ok := has_table_privilege('authenticated', 'public.ec_people', 'select');
  ok := cols = 2 and not anon_ok and auth_ok;
  if ok then raise exception 'EC TEST 005 PASS: profile_cols=% anon_can_read=% auth_can_read=% (rolled back)', cols, anon_ok, auth_ok;
  else raise exception 'EC TEST 005 FAIL: profile_cols=% anon_can_read=% auth_can_read=% (rolled back)', cols, anon_ok, auth_ok; end if;
end $$;
rollback;
