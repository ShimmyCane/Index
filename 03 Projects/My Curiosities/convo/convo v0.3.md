# My Curiosities: convo v0.3

Date: 2026-12-11

Round 3. Follows convo v0.2. Jimmy wrote: "Continue with your recommendations, please." So the recommended answers were applied, and this round records what was built and what is still open.

## Answers to convo v0.2 (recommendations applied)

- **Q1 Intake and prompt pace:** a. Yes, as written: eight-question intake, then one prompt at a time, two a day at most.
- **Q2 Profile fields:** a. As drafted. `age_band` is in the database only, never in the repo. (The database is not built yet.)
- **Q3 How answers come back:** a. Tap an option, or write "in my own words". Speaking is a later step (it needs the microphone permission).
- **Q4 First topic:** not chosen. No recommendation was given, so the room starts empty. Jimmy to name the first topic when ready.
- **Q5 Run schedule:** a. Claude Code runs once a day on a schedule, plus by hand when asked. Not built yet: no run exists.

## What was built (MVP 0.1.0)

`03 Projects/My Curiosities/index.html`, device storage only:
- Intake (eight questions, first name first).
- Today: one prompt at a time, with a kind "why", two a day at most, "Not now" stops it for the day, no scores.
- Room: renamable; topics with interest 1 to 5 and a lens.
- Capstone: kind, name, date (optional), memory, topics used. Pin it.
- Memories: the pinned capstones.
- ⚙️: Show errors (opt-in, at the bottom), check storage, export the data as text, erase this device (tap twice), build number.

Tested headless at 390 and 820 widths: no JavaScript errors, no sideways scroll, full run through intake, a prompt, a topic and a pinned memory.

## Decisions for the next round

- **Profile storage** (Q4 in v0.1): the family database, built after the MVP has been tried on a device. Tables are drafted in `database.json` as `planned`, not applied.
- **Tutor run** (Q5 in v0.2): not built. The first run needs a planned batch of lessons and some recorded answers.
- **Lessons:** which topics and lessons the tutor writes first.

## Questions for Jimmy

1. **First topic (Q4):** what should the room start with? Name one topic, or a few to pick from.
2. **Try it on a device:** open `03 Projects/My Curiosities/index.html` on the iPad, and tell me what felt right, what did not, and what a child would stop on. Notes go to convo v0.4.
3. **Next step:** after the device test, should the database come next (family sign-in and the `mc_` tables), or the tutor run?

## Notes for Claude (not questions)

- Nothing private is in the repo: the first name is only in the browser's storage on the device.
- The home page tile was added under the standing exception for a project's first build. Jimmy reviews from that link.
