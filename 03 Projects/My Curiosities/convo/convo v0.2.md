# My Curiosities: convo v0.2

Date: 2026-12-11

Round 2. Follows convo v0.1. Answers to v0.1's open items are below, then a draft of the profile for review, then questions. Answer inline, or in a short line under each question. Each question has a **Suggested** answer.

## Answers to v0.1's open items

- **Q2, first thing a person does ("a quick survey"):** Jimmy: "It is up to you. You should take a look at the profile and review it. Determine what to ask and when best to ask it." Claude's decision: see "Profile and first questions" below. Proposed for confirmation in Q1.
- **Q5, where the AI calls run:** Jimmy: "The AI calls will run through Claude Code from the back end, after a series of lessons and recording the inputs. I will have some information on the back end to progress with the profile, maybe plan for the next set of lessons and the next set of conversations. Look at the Test Bank repo and the Adventure repo to see how we can have prompt questions and responses, and how we can have async conversations." This confirms that no AI key sits in the browser (lesson H4). Recorded in the brief. The async pattern is in "What the two repos show" below.
- **Q4, where profiles and progress live:** Jimmy: "You will build them." Decision: the family Supabase project, with a family sign-in, from the start. Built with `/supabase-setup`, after this round is answered.

## What the two repos show

I read `ShimmyCane/test-bank` (schematic, JSON schema) and `ShimmyCane/adventure` (storyteller instructions, schema, world files).

**From Test Bank (prompts and responses):**
- Question content is kept apart from the knowledge map. The map holds topics with stable ids, and links from questions to topics. The map never copies the question text (lesson L5, L1).
- Four answer types: `multiple_choice`, `true_false`, `fill_in_blank` (accepted answers), `select_keyword`. Each prompt says what counts as a correct answer and why (`explanation`, `traps`).
- A reading passage is stored once and referred to by id.
- Mastery is shown by category and subcategory, not as one score.

**From Adventure (async conversation):**
- The family writes scenes at any time, and each one waits as a `waiting` turn. A scheduled Claude session (the "storyteller") reads all waiting turns in order, writes the next page, and marks the turns used. The page is ready when the family next opens it. Nothing waits on a live model.
- Each run is logged (`adv_runs`) with a status and a short note, so a failed run shows as "resting tonight" and does not break the app.
- Outlines are planned ahead, and the next planned page is the one written. Outlines can change as the family plays.
- Rules are stored as database entries that the storyteller reads first (for example: a wrong answer gets a gentle hint, never a dead end).
- Peek, short and long versions of each page, so a child can take a small or big piece at a time.
- A rule that keeps the tone: a funny moment in every page.

**What we take for My Curiosities:**
- Prompts are short, with 2 or 3 options and an "Other" answer. Each prompt has a reason and a kind hint.
- Responses are saved as they come. A scheduled Claude Code run reads new responses, updates the profile, and writes the next set of prompts and lessons. Nothing is generated while a child is looking at the screen.
- Topics (knowledge map) are separate from the profile. The profile links to topics with its own notes (Jimmy's example: two people like red, one through motion and one through paint).

## Draft profile, for review

A profile belongs to one person: the parent, a child, or the family. It holds a person's current state, not the content.

Fields (proposed):
- `id`, `first_name` (first name only), `role` (parent, child), `active` (on/off)
- `age_band` (optional, a range such as "under 8", "8 to 11", "12 and up"; never a birth date) (**Suggested:** keep, in the database only)
- `learning_style_notes` (free text the person or parent writes; short)
- `dislikes` and `frustration_signals` (what makes this person stop; used to pace prompts)
- `current_rooms` (which rooms the person is working in now)
- `created_at`, `updated_at`

Per person, per topic (the link that holds the lens):
- `profile_id`, `topic_id`
- `interest` (1 to 5, the person's own rating)
- `understanding` (1 to 5, what the tutor sees; shown as a range, never as a grade)
- `lens` (short phrase: "through motion", "through paint")
- `notes` (free text)
- `last_seen_at`

Shared knowledge (not per person):
- `topics`: stable id, name, parent topic, short description. Like Test Bank's knowledge map.
- `rooms`: name, the people in it, and the topics in it. Rooms move when interests change.
- `capstones`: name, kind (performance, presentation, object, piece of work, music, lesson), date (optional), status, a memory note, and the topics it used.

Async conversation (the Adventure pattern):
- `prompts`: the question, options, the reason for it, a kind hint, the profile it is for, status (planned, sent, answered, skipped).
- `responses`: the chosen option or free text, the time, and whether it was read by the tutor run.
- `runs`: each Claude Code run, its status and a short note, the same as Adventure's `adv_runs`.
- `rules`: entries the tutor reads first (for example: "try before the answer, unless frustrated"; "wrong scores can show, kindly").

Row-level security: a person sees their own profile. A parent sees all profiles. Children see their own. Written in the same step as the table (lesson S3). The publishable key is the only key in the browser (lesson S8).

## Profile and first questions (my proposal; Q1 below asks you to confirm)

**When to ask:** not all at once. A short intake, then one prompt at a time.

1. **Intake, once per profile, about three minutes.** Eight questions, each with a few options and "Other":
   - What are you curious about right now? (choose up to three topics, or type)
   - What do you do when something is hard? (try again, ask, stop, look it up, do something else)
   - How do you like to learn? (watch, read, make, talk, practise)
   - What makes you stop? (too long, too hard, too easy, being watched, other)
   - What have you made or done that you are proud of? (type or record; feeds the first capstone)
   - Which of these would you like to try? (a performance, a presentation, an object, a piece of music, a lesson)
   - What would you like to know by the end of the month?
   - Anything you never want the app to do? (feeds the "should never happen" rules)
2. **Then one prompt per session**, at most two a day, never after a stop signal. Prompts are picked from the next planned lesson, and they test one thing at a time.
3. **Each answer is kept as written** and added to the profile at the next run (not in the page).
4. **Re-ask every few weeks** a shorter version of the intake (three questions) to see what changed.

For a young child (the first test is with you, so this is for later): the intake is read aloud and answered by pressing a big button. This is not built yet.

## Questions

**Q1. Confirm the first questions.** Is the intake of eight questions right, and is "at most two prompts a day" right?
- a) Yes, as written. **Suggested**
- b) Shorter intake (five questions).
- c) Longer intake (up to twelve).
- Other:

**Q2. The profile fields.** Does the list above fit? Is `age_band` in the database (not the repo) right?
- a) Yes, as written. **Suggested**
- b) Drop `age_band`.
- c) Add something:
- Other:

**Q3. How answers come back.** A prompt appears in the app. How does the person answer?
- a) Tap an option, or type "Other". **Suggested** (works on iPad and needs no microphone)
- b) Speak it, and it is transcribed (needs the microphone permission; one request per visit, lesson H11).
- c) Both, with a tap as the fallback.
- Other:

**Q4. The first topic.** What is the first topic to test the whole loop with? Pick one or name your own (for example, a topic you are curious about, or a topic for a lesson you are planning). The suggestion is to test with you as the only candidate, as in v0.1.
- Other, name it:

**Q5. Lesson runs.** Claude Code runs from the back end. How often does it run?
- a) Once a day, on a schedule, plus by hand when you ask. **Suggested** (the Adventure pattern: nightly, plus "run it now")
- b) Only by hand.
- c) After each batch of answers arrives.
- Other:

## Notes for Claude (not questions)

- Nothing is built until the answers are back. The database tables are drafted as `planned` only, in `03 Projects/My Curiosities/database.json` when they are confirmed.
- The two repos were read, not changed. The read-only clones are in `/home/user/shimmycane/`.
- Family details stay in the database under the family sign-in, never in the repo (lesson L17).
