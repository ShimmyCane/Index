# My Curiosities

Track: A. Family play (confirmed in `convo/convo v0.1.md`, Q0)

Purpose: a family learning framework: a mind map of rooms that each person fills with what they are curious about, with a tutor that keeps a research folder for each person, so each child is met where they are and can explore further.

Status: MVP 0.1.0 (2026-12-11; device storage only; `index.html`). Not yet tried on an iPad or with a child.

## Who it is for

- Each family member has a profile: the parent, each child, and the family as a whole.
- The tutor is tuned to each profile. It tracks where a person is, what they are ready for next, and where the weak spots are.
- The parent builds the framework, plans lessons, and uses the research folder.

## Core ideas (from the start of the project, to be tested in convo v0.1)

- **Rooms:** a mind map with rooms. A room holds topics, and each topic holds what a person has learned or is exploring.
- **Tutor:** finds the gaps, suggests the next step, and helps fill rooms with material.
- **Research folder:** holds topics, grown over time. Each person's interpretation of a topic lives in the database under their profile; only the relevant topics are linked from a profile. Includes teaching, mentoring, coaching and parenting material.
- **Capstone projects:** a tangible deliverable (performance, presentation, object, piece of work, music, lesson) that can hold a memory. Not a problem set, not abstract. Planning one takes real effort, so the app helps identify possibilities and steps.
- **Rooms:** co-created by the person and the tutor, and movable as interests grow and fade.
- **Lessons:** planned together, with help from LLMs, and kept as content apart from the engine.
- **Points and worksheets:** not important for now.

## Main pages

One page, `index.html`, built from the recommendations in convo v0.2:
- **Intake** (panel): first name, then eight questions (what I am curious about, what I do when it is hard, how I learn, what makes me stop, something I am proud of, what I would like to try, what I would like to know by the month's end, what it should never do). Each has options and "in my own words".
- **Today** (open by default): one prompt at a time, with a kind "why". At most two a day. "Not now" stops it for the day. No scores.
- **Room** (collapsed on a phone): rename the room; add topics; interest 1 to 5 and a lens per topic.
- **Capstone** (collapsed on a phone): kind, name, date (optional), memory, topics used. Pin it.
- **Memories** (collapsed on a phone): pinned capstones; remove.
- **⚙️** (lower right): Show errors (opt-in, at the bottom), check storage, export the data as text, erase this device (tap twice), build number.

Not built yet: more than one room, more than one profile, the tutor run, rules, and sign-in.

## Database plan

Decided in convo v0.2 (Q4: the family database, built by Claude). Tables are drafted as `planned` in `database.json` (prefix `mc_`, Family project). Not applied. Applied after the MVP has been tried on a device, with the family sign-in. Row-level security in the same step as each table.

## Feedback plan

Device first (MVP 0.1.0): "Notes for improvement" in ⚙️, saved under `mc.notes`. Each note records the profile it was written under (`who`, the first name on the profile), the date (`date`, local), the time (`at`), the version, and the panel last touched (`where.item`, `where.label`). Status is open, done or archived, set by buttons; the filter shows any one status or all. Erase this device clears the notes. Not yet in the family database; that comes with the database step.

## Controls plan

Not applicable: no movement, steering or aiming.

## Palette & defaults

Track A defaults: the Family Habits look (Quicksand, Orbitron, Patrick Hand; ink, paper and sun palette; offset shadows; asymmetric radii; polka dots). Large touch targets. Everything secondary in ⚙️ (lower right).

## Privacy

- Family details (names beyond first names, ages, school, health, photos) are never committed to this public repo. They live as device settings or in a `private/` folder.
- Profiles are device settings, never content (lesson L17).

## Lessons to apply

Chosen on 2026-12-11 from the lessons index (tracks: family play app, plus the database chapter).

- **W1** Clarify before building: convo v0.1 holds the questions. No build until they are answered.
- **W7** Set the track first: Track A, proposed, to be confirmed.
- **W3** Ask "What should never happen in this tool?": asked as a question in convo v0.1.
- **W12** Keep the seed small: the first version is one room, one profile and one capstone.
- **W13** Lessons from past work, never the past work: only general lessons go into the repo.
- **L1** Keep content separate from the engine: rooms and lessons are JSON data beside a generic engine.
- **L3** Every answer key traces to its passage: each research source is written down with the material it supports.
- **L16** Only link a video that a search returned.
- **L17** Family details are a device setting, never content.
- **L8** Answer pages beat inline answers for decision rounds: use the answer page for the round after v0.1.
- **F7** Do not spoil the answer in the prompt: the tutor waits for the child's reasoning before it gives the answer.
- **F1** Keep frequent actions in fixed spots.
- **F2** Undo is a core mechanic.
- **F3** Explain in plain words, with the real numbers.
- **F6** Fewer, distinct options; cut what was dropped.
- **F11** Reuse the Family Habits look.
- **F12** Light pastels, bold borders, tactile depth.
- **P1** One gear everywhere, lower right.
- **P2** Errors are opt-in, at the bottom, behind ⚙️.
- **P17** Collapsible panels keep the header visible.
- **H1** GitHub Pages for anything that needs a device or a database.
- **H2** Offline-first when data is remote.
- **H3** Offline is not an error.
- **H4** Keep AI keys out of the browser: the tutor's model calls run server-side or through a copy-and-paste loop, never with a key in the page.
- **S3** Enable row-level security in the same step as the table.
- **S5** Never a sign-in email in a public migration.
- **S8** Only the publishable key goes in browser code.
- **S11** Shared project, prefixed tables, a registered owner.
- **W2** Verify on the real thing before calling it done (including phone width, P8).

## Open questions

In `convo/convo v0.2.md`: Q1 (intake and prompt pace), Q2 (profile fields), Q3 (answer method), Q4 (first topic, not yet chosen), Q5 (run schedule). The MVP uses the recommended answers to each: an eight-question intake, two prompts a day at most, taps first, no topic chosen yet, and a run once a day plus by hand.
