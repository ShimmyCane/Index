# Learner reports: add one, or show a profile

For the tutor. Reports live in `public.mc_reports` (Family project, tutor layer, no browser access). One row per person, subject, role (`learner` or `mentor`), date and lesson. Never copy a row into a repo.

## Add a report after a lesson
1. Make the transcript and report (`tools/lesson/lesson.py` in `ShimmyCane/Chinese-Character-Strokes`). Have a person check who is speaking.
2. Insert one `learner` row and, if an adult taught, one `mentor` row, finding `profile_id` in `mc_profiles` by first name. Do not overwrite an earlier date.
3. `data` holds: `source`, `ratings` [{area, stars 1 to 5 or null, sure, why}], `words` [[theme, well|work|focus|heard, word, pinyin, meaning, evidence, unsure 0|1]], `notes`, `report`, `learned`, `next`, `ideas`.
4. End the report with one "keep doing" and one "try next", and no longer list (2027-01-01).
5. Keep the same area names from one date to the next, so the dates compare. No stars for what was not observed.

## Show a profile ("show me ...'s profile")
```sql
select jsonb_agg(jsonb_build_object('person', p.display_name, 'subject', r.subject, 'role', r.role,
         'observed_on', r.observed_on, 'title', r.title, 'data', r.data) order by r.observed_on)
from public.mc_reports r join public.mc_profiles p on p.id = r.profile_id
where p.display_name in ('<LEARNER>', '<MENTOR>');
```
A mentor's rows belong on a learner's page only for the same date and title. Save `{"learner": "...", "note": "...", "reports": [...]}` outside the repo, run (from a clone of `ShimmyCane/Chinese-Character-Strokes`) `python3 -I tools/lesson/profile.py reports.json page.html`, and send the page.

Audio and full transcripts are not kept in the database.
