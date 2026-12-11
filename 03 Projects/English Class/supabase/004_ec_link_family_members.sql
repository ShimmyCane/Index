-- English Class round 4: link the one shared family login to every family member, the same way the other
-- family apps link a sign-in (one row per person; Massage Map does this with mm_members). Re-runnable.
-- Guarded like family_001_roles: it runs only when there is exactly one account, and never uses an email.
-- A new family member is linked by hand afterwards:
--   insert into public.ec_members (user_id, family_member_id) values ('<login id>', '<member id>') on conflict do nothing;

alter table public.ec_members drop constraint if exists ec_members_pkey;
alter table public.ec_members add constraint ec_members_pkey primary key (user_id, family_member_id);

do $$
declare n int;
begin
  select count(*) into n from auth.users;
  if n <> 1 then raise exception 'expected exactly one family login, found %. Link by hand.', n; end if;
  insert into public.ec_members (user_id, family_member_id)
    select u.id, m.id from auth.users u cross join public.family_members m
    on conflict do nothing;
end $$;
