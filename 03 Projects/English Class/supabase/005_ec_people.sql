-- English Class round 5: profiles come from the family database. A profile is the family member (family_members)
-- joined to their English Class settings (ec_profile: age, age band, goals). The app reads ec_people, not a copy.
-- Re-runnable. Read access follows the family login rules. Anon cannot read it.
alter table public.ec_profile add column if not exists age integer check (age between 3 and 120);
alter table public.ec_profile add column if not exists band text check (band in ('little', 'early', 'older', 'adult'));

create or replace view public.ec_people with (security_invoker = true) as
  select f.id as member_id, f.name, f.role, f.display_order, p.age, p.band, p.stated_goals
  from public.family_members f left join public.ec_profile p on p.member_id = f.id;

revoke all on public.ec_people from anon;
grant select on public.ec_people to authenticated;
