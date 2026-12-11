-- Rolled-back test for 002_ec_admin_login.sql, run on top of 001 (already applied). Runs 002 inside one transaction,
-- checks, then fails on purpose with the results in the message (rolls everything back). Expected: EC TEST 002 PASS.
begin;
-- English Class round 2: the family uses one shared login, which acts as an admin for every family member.
-- So any family login linked in ec_members can read and write the rows of every family member.
-- Each row still names the family member it belongs to (member_id), so each person keeps a profile and record.
-- Re-runnable. Replaces the own-rows policies from 001.

drop policy if exists "ec profile own rows" on public.ec_profile;
drop policy if exists "ec plans own rows" on public.ec_plans;
drop policy if exists "ec submissions own rows" on public.ec_submissions;
drop policy if exists "ec critiques own rows" on public.ec_critiques;
drop policy if exists "ec errors own rows" on public.ec_errors;
drop policy if exists "ec assessments own rows" on public.ec_assessments;
drop policy if exists "ec reading own rows" on public.ec_reading_log;

drop policy if exists "ec family login profile" on public.ec_profile;
create policy "ec family login profile" on public.ec_profile
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login plans" on public.ec_plans;
create policy "ec family login plans" on public.ec_plans
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login submissions" on public.ec_submissions;
create policy "ec family login submissions" on public.ec_submissions
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login critiques" on public.ec_critiques;
create policy "ec family login critiques" on public.ec_critiques
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login errors" on public.ec_errors;
create policy "ec family login errors" on public.ec_errors
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login assessments" on public.ec_assessments;
create policy "ec family login assessments" on public.ec_assessments
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop policy if exists "ec family login reading" on public.ec_reading_log;
create policy "ec family login reading" on public.ec_reading_log
  for all to authenticated using (public.ec_is_member()) with check (public.ec_is_member());

drop function if exists public.ec_my_member();

update public.app_table_registry
set description = replace(description, 'Own rows only.', 'Any family login linked in ec_members (one shared login, admin for all family members) reads and writes these rows.')
where app = 'english-class' and description like '%Own rows only.%';
do $$
declare
  rls_count int; policy_count int; fam_policies int; own_policies int; fn_gone boolean;
  anon_blocked boolean; auth_fn boolean; anon_fn_blocked boolean; ok boolean;
begin
  select count(*) into rls_count from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname like 'ec\_%' and c.relkind = 'r' and c.relrowsecurity;
  select count(*) into policy_count from pg_policies where schemaname = 'public' and tablename like 'ec\_%';
  select count(*) into fam_policies from pg_policies where schemaname = 'public' and policyname like 'ec family login%';
  select count(*) into own_policies from pg_policies where schemaname = 'public' and policyname like '%own rows%';
  fn_gone := not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'ec_my_member');
  anon_blocked := not has_table_privilege('anon', 'public.ec_profile', 'select')
              and not has_table_privilege('anon', 'public.ec_submissions', 'insert');
  auth_fn := has_function_privilege('authenticated', 'public.ec_is_member()', 'execute');
  anon_fn_blocked := not has_function_privilege('anon', 'public.ec_is_member()', 'execute');
  ok := rls_count = 8 and policy_count = 8 and fam_policies = 7 and own_policies = 0
        and fn_gone and anon_blocked and auth_fn and anon_fn_blocked;
  if ok then
    raise exception 'EC TEST 002 PASS: rls=% policies=% family_policies=% own_policies=% fn_gone=% anon_blocked=% auth_fn=% anon_fn_blocked=% (rolled back)',
      rls_count, policy_count, fam_policies, own_policies, fn_gone, anon_blocked, auth_fn, anon_fn_blocked;
  else
    raise exception 'EC TEST 002 FAIL: rls=% policies=% family_policies=% own_policies=% fn_gone=% anon_blocked=% auth_fn=% anon_fn_blocked=% (rolled back)',
      rls_count, policy_count, fam_policies, own_policies, fn_gone, anon_blocked, auth_fn, anon_fn_blocked;
  end if;
end $$;

rollback;
