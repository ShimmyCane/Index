# English Class: convo v0.13

Jimmy: "review the notes saved in the database and implement them", then "did the sync work?". The sync worked: five notes arrived (framework notes, all from the sprint and passage panels).

## The five notes, and what changed
1. **"Notes are not saving?"** The first note was saved before sign-in worked. Fixed by the automatic sync (saves and notes go up once signed in). Now confirmed: the notes arrive.
2. **"I should see personal notes."** The notes list showed only this device's notes. Now, when signed in, it also shows the family list (framework notes, and notes for the learner chosen), with Mark done and Reopen.
3. **"This sprint is way too complicated."** The sprint panel now says one line of context ("Do one week at a time."), and the optional parts (copia drill, why each cut went) are folded under Optional.
4. **"Profiles should come from the family database, like other repos."** Done with a view, `ec_people` (family member joined to ec_profile), the same way the other family apps keep their people. The app reads it for the picker and the name. Age and band from the first set-up are saved to ec_profile, so a person's band follows them to any device.
5. **Easier passages, and children's stories.** Added public-domain sources: Tom Sawyer (easier adult, older children), Oz and Alice (children). Six passages with four checked questions each (72 questions in total). Each passage says which age bands see it. Early readers (7 to 9) see the children's passages and a Start button; little learners (6 and under) see the "being prepared" note.

## Limits
- Current stories from websites are not copied in. Their text is under copyright, so the page can only link to them, and only after checking each site's terms.
- The new passage questions are drafted by the tutor and need a person's check, like the first twelve.
- Early readers see only the reading start; the rest of the parts are hidden for them.
