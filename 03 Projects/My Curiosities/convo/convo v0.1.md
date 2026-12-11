# My Curiosities: convo v0.1

Date: 2026-12-11

Round 1: clarifying questions. Answer inline, or in a short line under each question. Each question has a suggested answer (marked **Suggested**). Answer "Other" in your own words at any time.

What I understood from your first message, so you can correct it:

- A framework that works like a mind map with rooms, where each room is a part of what a person knows or is curious about.
- A tutor that is always in the background, keeps a research folder for each person, and helps populate the rooms.
- Profiles for each family member, with the tutor tuned to each one.
- Capstone projects as the main goal: real, physical, dated efforts that tie what was learned to something you can touch. Planning them takes real effort, and the app helps with that.
- Lessons planned together, with LLMs helping to create them.
- Points and worksheets are not important.
- Your mind map repo is the same kind of idea for your own thinking, and the tutor might draw on it.

## Track

**Q0. Track.** This looks like Track A (family play): the users are the family and the children, and it should be iPad-first. Confirm or say B.
- **Suggested:** A. Family play.
- Other:

## Questions

**Q1. Who uses it first?**
- **Suggested:** You, as the builder and first user. A child second, once the first room works.
- Other:

**Q2. What is the first thing a person does in the app?**
- a) Add a topic to a room and say what they know about it. **Suggested**
- b) Plan one capstone project step by step.
- c) Ask the tutor what to explore next.
- Other:

**Q3. How does the tutor learn where each person is?**
- a) You tell it with a short check-in after a session.
- b) It watches answers in short exercises.
- c) You add a note after each session, and it watches exercises too. **Suggested**
- Other:

**Q4. Where do profiles and progress live?**
- a) On the device only.
- b) In the family database with a family sign-in, so every device sees the same rooms. **Suggested** (the Track A default)
- c) Both, device first, synced when signed in.
- Other:

**Q5. Where do the tutor's AI calls run in the first version?**
- a) None. The app builds a prompt you paste into an AI chat, and you paste the reply back to be checked. **Suggested** (the same pattern as the AI JSON loop)
- b) A background job on a server, with the key kept there.
- c) Direct from the page. (Not recommended: the key would be in the browser.)
- Other:

**Q6. What does a person's research folder hold?**
- a) Sources (with the link, only if a search returned it).
- b) Questions still open.
- c) Teaching ideas and practice notes.
- d) All of these, one folder per person and per topic. **Suggested**
- Other:

**Q7. What does a capstone look like?**
- a) A dated event with a list of steps to plan it (for example, a bake sale, with the steps and the people who help). **Suggested**
- b) An open-ended project in stages, with no date.
- Other:

**Q8. Rooms: fixed or chosen?**
- a) Start with five rooms that you rename (for example, Language, Numbers, Science, Making, Family life). **Suggested**
- b) Each person makes their own rooms.
- Other:

**Q9. What should never happen in this tool?** (asked to surface privacy and limits early)
- a) Family details leave the device or reach a public page. **Suggested** (it is a rule already)
- b) The tutor gives the answer before the child tries.
- c) A wrong answer shows as a failure or a score.
- Other, list them:

**Q10. What is the first version (MVP) with the smallest scope?**
- **Suggested:** one room, one profile, one capstone, no AI calls, device storage only. Then add the family database.
- Other:

**Q11. Your existing repos.** Should the English class and learning repos feed this?
- a) Keep them separate, and link to them from the research folder. **Suggested**
- b) Move their worksheets in as content now.
- c) Leave it for later.
- Other:

## Answers

(Answers to be copied here from the reply, with the date. Each answer stays exactly as written.)

## Notes for Claude (not questions)

- Nothing about children's names, ages, school or health goes in this repo. Use first names or "child" where needed.
- No database or page is built until the answers are back. No home page tile yet (the project has no runnable page).
