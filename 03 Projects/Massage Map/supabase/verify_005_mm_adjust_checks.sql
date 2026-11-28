-- Read-only checks after 005. Expected: two foreign keys present; the nudge limits present.
select conname from pg_constraint where conname in ('mm_adjust_part_fk', 'mm_choices_part_fk', 'mm_adjust_dx_check', 'mm_adjust_dy_check') order by 1;
