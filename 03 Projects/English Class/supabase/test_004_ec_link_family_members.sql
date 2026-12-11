-- Rolled-back test for 004_ec_link_family_members.sql. Expected: EC TEST 004 PASS.
begin;
alter table public.ec_members drop constraint if exists ec_members_pkey;
alter table public.ec_members add constraint ec_members_pkey primary key (user_id, family_member_id);
do $$
declare n int; links int; members int; ok boolean;
begin
  select count(*) into n from auth.users;
  if n <> 1 then raise exception 'expected exactly one family login, found %. Link by hand.', n; end if;
  insert into public.ec_members (user_id, family_member_id)
    select u.id, m.id from auth.users u cross join public.family_members m
    on conflict do nothing;
  select count(*) into links from public.ec_members;
  select count(*) into members from public.family_members;
  ok := links = members and members >= 4;
  if ok then
    raise exception 'EC TEST 004 PASS: links=% members=% pk=user_id+family_member_id (rolled back)', links, members;
  else
    raise exception 'EC TEST 004 FAIL: links=% members=% (rolled back)', links, members;
  end if;
end $$;
rollback;
