-- Read-only checks after 006. Expected: the two helper functions exist; the (person, part_id) keys exist.
select proname from pg_proc where proname in ('mm_is_member', 'mm_is_family') order by 1;
select conname from pg_constraint where conname in ('mm_choices_person_part_key', 'mm_adjust_person_part_key', 'mm_members_pkey') order by 1;
