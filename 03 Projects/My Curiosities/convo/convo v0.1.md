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

Answered 2026-12-11. Wording kept as written. Where an answer differs from the suggestion, the note after it says what that changes.

- **Q0 Track:** Yes (Track A).
- **Q1 Who uses it first:** Yes (you first, a child second, once the first room works).
- **Q2 First thing a person does:** Other: "Answer a quick survey"
  - *Differs from the suggestion.* A survey is not one of options a to c. Clarify what the survey asks (see the open questions below).
- **Q3 How the tutor learns where each person is:** Other: "All of the above"
  - *Differs.* Covers a, b and c: a short check-in, watching exercise answers, and notes after each session.
- **Q4 Where profiles and progress live:** not answered in this round.
- **Q5 Where the AI calls run:** "Yes" (written against option c, "Direct from the page").
  - *Unclear.* The suggestion was a (paste-and-check, no key). The "Yes" sits against c, which was marked not recommended, so it may be a yes to the suggestion. Confirm. No AI key goes in the browser either way (lesson H4).
- **Q6 What a research folder holds:** Other: "The research folder actually just holds topics. The database should organize individual preferences and how they interpret those topics in other words two people can like the color red but as their experiences differ, maybe one is about motion and the other is about paints the research folder it gets grown out, but only the relevant folders gets pointed to the database under the profile."
  - *Differs.* The research folder is a store of topics, not sources and notes. Each person's interpretation of a topic lives in the database under their profile. Topics grow out of the folder, and only the relevant ones are linked from a profile.
- **Q7 What a capstone looks like:** Other: "A physical deliverable it could be a performance a presentation an object, a piece of work, a piece of music a lesson. It should be something that we can pin memories too. It's not going to be a series of problems. It's not going to be something abstract."
  - *Differs.* A capstone is not limited to a dated event. It is a tangible deliverable (performance, presentation, object, piece of work, music, lesson) that can hold a memory. It is not a set of problems and not abstract.
- **Q8 Rooms:** b, with a tutor: "A tutor and the person who works together to create their own rooms and as interest interests develop and wane rooms can be shifted around too I'm sure."
  - *Differs.* Rooms are co-created by the person and the tutor, and they can be moved as interests grow and fade.
- **Q9 What should never happen:**
  - a) Family details leave the device or reach a public page: Yes.
  - b) The tutor gives the answer before the child tries: "If the child is really frustrated, that's OK"
    - *Differs.* The rule is "try first", except when the child is really frustrated.
  - c) A wrong answer shows as a failure or a score: "You are dealing with humans. Sometimes you need to show a wrong scores. Sometimes you need to be kind and gentle. For sure, the research folder should have a lot on just proper teaching, proper mentoring, proper coaching, proper parenting"
    - *Differs.* Wrong scores may be shown, and the tutor should be kind and gentle when that fits. The research folder holds teaching, mentoring, coaching and parenting material.
  - Other: "Your role will always be kind, responsible and caring. You are not expected to be able to teach anyone mastery, but rather to nurture and guide. We will first test with myself as the candidate and once I'm more comfortable, we can expand the age groups."
- **Q10 First version (MVP):** "Ok" (accepts the suggestion: one room, one profile, one capstone, no AI calls, device storage only; then the family database).
- **Q11 Existing repos:** Other: "This is a framework it is an MVP for now. It is absolutely OK to just reference them. You are free to steal and borrow things from them, but you know that it's likely they will be progressing quicker as their purpose are much more focused."
  - *Close to a.* Keep the other repos separate and reference them. Borrowing ideas is allowed.

**Open after these answers** (to settle in convo v0.2):
1. Q2: what does "a quick survey" ask, and when is it shown?
2. Q4: profiles and progress: device, family database, or both? Not answered.
3. Q5: confirm the "Yes" (the suggested option a, or option c).
4. Q6 and Q7: whether a profile links to topics only, and the data shape for a profile's interpretation of a topic.

## Notes for Claude (not questions)

- Nothing about children's names, ages, school or health goes in this repo. Use first names or "child" where needed.
- No database or page is built until the answers are back. No home page tile yet (the project has no runnable page).
