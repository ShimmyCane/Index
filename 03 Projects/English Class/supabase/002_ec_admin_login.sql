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
