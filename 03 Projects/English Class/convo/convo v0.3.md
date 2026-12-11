# English Class: convo v0.3

Answers to the round 2 questions in convo v0.2 (given inline by Jimmy on 2026-12-11). v0.2 is unchanged.

## Answers
2. **Family members:** the people in the family database are different users (for example Paul). Each gets their own profile and record, as family members.
3. **Parent login:** no. There is one login for the family, and it effectively has admin capability over all the users. No separate tutor or parent login is needed.

## What changed
- **Database (round 2, `supabase/002_ec_admin_login.sql`):** the own-rows rule is replaced by "any family login linked in `ec_members` reads and writes all family members' rows". Each row still names its family member (`member_id`), so each person has their own profile and record. Tested on a rolled-back transaction, then applied. Verified: 8 tables with RLS on, 7 family-login policies, no own-row policies, 8 registry rows.
- **Applet (build 2026-12-11-3):** a "Whose record are you working on?" picker in ⚙️, loaded from the family members. Profiles, plans, submissions, critiques, scores, reading log and habit counts are kept per person, both on the device and in the database. The record list shows only the person chosen.

## Notes
- The family login's link to a family member (`ec_members`) is still set by hand.
- `family_members` has RLS off and anon can read it. It is not this project's table, so it is flagged to the owner, not changed here.
- Week drafts in Sprint 1 are device-wide working text, not saved records; they are not split by person yet.
