# My Curiosities: brief

**Second job (2026-12-25).** Also the caretaker of the repos (`planning/caretaker.md`); it stays in Index for that reason. `/monthly-checkup` was rebuilt: a scan script, two helper agents, one work order per repo. Tested on 14 learning repos, not yet run in full. New books: `tech_debt.md`, `territories.md`, `books/`. Next: the first full round, on Jimmy's word.

**Now (2026-12-22).** This is the tutor's project, above the learning repos. Start with `03 Projects/My Curiosities/planning/tutor_charter.md` and `planning/todo.md`.

- **Built:** `research/` (16 topics from one `topics.json`, 2 teaching notes), `planning/`, `palace/family_curiosities.json`, `tools/build_topics.js`. The app is unchanged at 0.1.0.
- **Tickets:** 18 opened on 2026-12-22 in Mind-Palace and the 16 learning repos (`planning/tickets.md`).
- **20 Questions:** `questions.html` (0.2.0). Signed in, each person answers their own set (prompts at sort 100 to 119); signed out, a general set stays on the device. An asked-for exception to two prompts a day.
- **Database:** `supabase/001_mc_tutor.sql`, 12 tables in two layers. Rehearsed locally with the topics and the people seed: loads twice cleanly, 31 of 31 access checks. **Applied to the live Family project 2026-12-22**, topics, profiles and questions loaded, access test 31/31 live.
- **People:** profiles were built from the evidence and are in the gitignored `private/` folder of that session, sent to the owner as files. They go into the database after the tables do.
- **Next:** apply, test live, load topics and people, then a first run by hand.

## Earlier (to 2026-12-11)

**Status:** MVP 0.1.0 (2026-12-11). `index.html`: intake, Today prompt, one room with topics, capstone and memories, ⚙️ settings. Device storage only. Smoke-tested headless at phone (390) and iPad (820) widths: no JavaScript errors, no sideways scroll, full run through intake, prompt, topic and pinned memory. Not yet tried on a real iPad or by a child. Home page tile added (standing exception, first build).

**Built on the recommended answers (convo v0.2):** the user said to continue with the recommendations. So Q1 a, Q2 a, Q3 a, Q5 a are in the MVP. Q4 (first topic) is not chosen: the room starts empty.

**Goal:** a family learning framework. A mind map of rooms that each person fills with what they know and what they are curious about. A tutor, tuned to each profile, finds where each person is and helps populate the rooms. Each person has a research folder the tutor keeps up. Capstone projects (real, physical, dated efforts) are the main reward. Lessons are planned together, with LLMs helping to create them.

**Track:** A, proposed (family play, iPad-first). To confirm in `convo/convo v0.1.md` (Q0).

**Related:** the user's mind map repo (their own learning preferences and how they organise things). Possible link later; not part of the seed.

**Decided (convo v0.1, answered 2026-12-11):**
- Track A confirmed. First user is the parent; a child second, once the first room works.
- Research folder holds topics. Each person's interpretation of a topic lives in the database under their profile; only relevant topics are linked.
- Capstone: a tangible deliverable (performance, presentation, object, piece of work, music, lesson) that can hold a memory. Not a problem set, not abstract.
- Rooms are co-created by the person and the tutor, and can move as interests grow and fade.
- Tutor: try first, except when the child is really frustrated. Wrong scores may show; be kind and gentle when that fits. Role: kind, responsible, caring; nurture and guide, not mastery.
- Test first with the parent as the only candidate; widen the age groups later.
- MVP: one room, one profile, one capstone, no AI calls, device storage. Other family repos are referenced, not merged.

**Round 2 (2026-12-11, convo v0.2):**
- Q2 first step: Claude decides. Draft: an eight-question intake, then one prompt at a time, at most two a day. Confirm in v0.2 Q1.
- Q4 profile storage: the family Supabase project, with a family sign-in. Claude builds it (after v0.2 is answered).
- Q5 AI calls: none in the browser. Claude Code runs from the back end, after a batch of lessons and recorded answers; it updates the profile and plans the next prompts and lessons. Pattern taken from Adventure's storyteller (waiting turns, run log, planned outlines) and Test Bank (question bank separate from the knowledge map).
- Draft tables (all `planned`): profiles, profile_topics, topics, rooms, capstones, prompts, responses, runs, rules. Prefix to be chosen with the registry.

**Open:** v0.2 Q1 to Q5 (intake, fields, answer method, first topic, run schedule).

**Open:** all of convo v0.1, Q0 to Q11.

**Next step:** user answers convo v0.1. Then write the answers into the convo (answer page or inline), update the schematic, and plan the database if profiles need one.

**Privacy:** the user's first message named family members and an event. None of that is in the repo. Only general descriptions are kept.

## Lessons to apply

See `03 Projects/My Curiosities/schematic.md`, section "Lessons to apply". The list there is the same as this brief's list. Chosen from chapters: family play app, learning and content apps, how we work, tools and checks, graphic and screen standards, hosting, and data.
