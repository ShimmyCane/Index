# Advanced volume 3: story, branching and voice

The creative volume. Questions this answers: how do I plan a story so the numbers and the text agree? How do I keep a branching story reachable and free of loops? How do I make a voice or a narration sound right and stay in step with the text? How do I stop a game's mechanics leaking into a book?

Sources: `FGW` Felix Gear Wars (four story-lesson files: planning, Book 1, Book 2, Book 4), `ADV` Adventure (`04 AI/Graduated/Adventure/story_lessons.md` and `lessons.md`), `VOICE` Voice (`notes/lessons.md`), `GROW` Growth, `PAPER` Paper Again.

## A. Plan before you draft

1. **Set the word budget per chapter before drafting.** A first draft ran 8,160 words for a 5,000-word book. Check the budget at each chapter.
   - *Example:* 450 words per chapter, 5,000 total; check after chapter 3, not after chapter 10.
   - *Source:* `FGW` Book 1 #1.
2. **Name the antagonist, their want and the threat's source in chapter 1.** The King appeared only in the last chapter, and the journey pointed at a stranger.
   - *Graphic:* a three-line chart for each book: antagonist, want, origin, first chapter they appear.
   - *Source:* `FGW` Book 1 #4, #6.
3. **Write the hero's want, flaw, obstacle and change on one line each, before chapter 1.** The flaw appeared only in chapter 8 and had to be built backwards.
   - *Source:* `FGW` Book 1 #7.
4. **Write the whole-story map before the chapter outline.** The reason the waves return came late. Map the overarching cause first.
   - *Source:* `FGW` Book 1 #6.
5. **Choose the word spine after the first full draft.** Twenty-two scheduled words lost most callbacks when chapters were cut. Choose from the words that appear naturally.
   - *Source:* `FGW` Book 1 #2.
6. **Gloss at most eight taught words.** Narrator glosses made the book sound like a glossary; let speech and context teach the rest.
   - *Source:* `FGW` Book 1 #3.
7. **Ask what each scene does.** Each answer removed a line or gave it a job.
   - *Source:* `FGW` Book 1 "what worked".

## B. Mechanics and story

8. **Every mechanic needs a story reason.** The test: remove the game mechanic; does the scene still make sense? If not, the mechanic is leaking.
   - *Source:* `FGW` Book 1 #5.
9. **Vary chapter endings on purpose.** A faraway sound at the end of almost every chapter became a tic by chapter ten. Allow one or two far-off hooks per book.
   - *Source:* `FGW` Book 1 #8.
10. **Give each scene one want from one character.** The strongest scenes each have one character asking for one thing.
    - *Source:* `FGW` Book 1 "what worked".
11. **Brief before writing, and put each new instruction in the brief the same hour.** Later writers start from the brief.
    - *Source:* `FGW` Book 2 "what worked" #1.
12. **Ask what the book is for before the first phase.** A change of goals arrived mid-writing and contradicted an instruction.
    - *Source:* `FGW` Book 2 "what went wrong" #1.

## C. Cutting and growing

13. **Grow, cut hard, grow again.** Full scenes first, then a cut of about 30%, then only what the cut showed was missing. The cut found 15 seams.
    - *Example:* 11,382 words grown; 8,125 after the cut; 9,248 after the precise regrowth.
    - *Source:* `FGW` Book 2 "what worked" #4.
14. **Give each pass a "must cut" list as well as a "must keep" list.** Word targets were missed upward every pass without one.
    - *Source:* `FGW` Book 2 "what went wrong" #3.
15. **Cutting asks what the chapter is for, and keeps only that.**
    - *Source:* `FGW` Book 1 "what worked".

## D. Branching stories

16. **Work backwards from a funnel.** Set the number of readers you want at the ending, then each step's pass rate, then the entry.
    - *Graphic:* a funnel: entries, then each step's pass rate, then the rare ending. Multiplied exits explain why a rare ending fell below 1%.
    - *Source:* `FGW` Book 4 #7.
17. **Check for loops before every rewire.** A back-link must go to a page the reader has not passed. A loop shipped for four versions because the full walk had become too slow to run.
    - *Source:* `FGW` Book 4 #1, #2.
18. **Sample readers for speed, walk exactly for correctness.** Sampling gives seconds; an exact walk is kept for small books.
    - *Source:* `FGW` Book 4 #2.
19. **A choice should change what happens, or it is not a choice.** Two buttons leading to the same page with a different name are a stub.
    - *Source:* `FGW` Book 4 #13.
20. **A word in a button can move the numbers.** "Back", "give" and "share" lifted one bucket from 8% to 16% when the label changed. Read the wording of the buttons when a mix moves for no reason.
    - *Source:* `FGW` Book 4 #14.
21. **Change one lever at a time, and re-read the whole table.** Tags beat guessing.
    - *Source:* `FGW` Book 4 "what worked".
22. **Reserve id ranges in one file, and check new ids against it.** Two ranges collided.
    - *Source:* `FGW` Book 4 #3.
23. **Check a new name against the retired list and the cast.** A new name clashed with one the tools had retired.
    - *Source:* `FGW` Book 4 #5.
24. **Stub pages are sketches until written.** Generic placeholder text reads as a stub; mark it so it is not mistaken for finished.
    - *Source:* `FGW` Book 4 #9.

## E. Story data and tools

25. **Tokens, not numbers, in the text.** Keep a variable's name in the sentence so the text stays true when the number moves.
    - *Source:* `GROW` #3.
26. **Use the same story format for every language or voice.** One cast, one set of notes, the same line order; a check compares the line counts.
    - *Source:* `VOICE` #15.
27. **Keep the source text with the audio.** The text is the fingerprint, so the page can tell the audio is stale.
    - *Source:* `VOICE` #3.
28. **Notes once, shown in every language.** Translations keep the English line order and point to it.
    - *Source:* `VOICE` #10.
29. **Filter script lines, not text fields.** A regex on every text field narrated a director's note as a line.
    - *Source:* `VOICE` #24.

## F. Voice and narration

30. **Speak whole lines in one request.** Splitting speech at commas made it halting and 40 to 60% longer.
    - *Source:* `VOICE` #19.
31. **Let the baker own the tokens.** Python and the browser split the same text differently; store the token list with its timings.
    - *Source:* `VOICE` #2.
32. **Run in-browser models in a worker.** A model on the main thread froze the page for 30 s; a worker kept it responsive.
    - *Source:* `VOICE` #6.
33. **Input quality shows in the clone.** A compressed, noisy recording gave a raspy clone. Record quiet and close before judging the model.
    - *Source:* `VOICE` #21.
34. **Zero-shot cloning does not learn from more clips.** More clips help only if you pick the best one, or fine-tune. Say so before planning around it.
    - *Source:* `VOICE` #20.
35. **Test the playing device before changing the recordings.** A stutter heard everywhere, in every file, was the Windows output. Play the same files on a second device first.
    - *Source:* `VOICE` #17.
36. **Check the detector before trusting it.** A detector that reported nothing also reported nothing on slowed speech. Run a positive control.
    - *Source:* `VOICE` #18.
37. **A recording is deterministic.** Re-running with the same model and voices gives the same file. A new sound needs a new model or voice.
    - *Source:* `ADV` story lessons.
38. **Stop audio cleanly.** Clear the event handlers first, then remove the source.
    - *Source:* pool, "Audio and story worlds" (Adventure, 2026-11-10).

## G. Creative rules for the family (Adventure)

39. **Keep role keys in the lessons, never names or scene text.** The lessons record "athena" and "the storyteller", not the people who play.
    - *Source:* `ADV` story lessons header.
40. **Family profiles and pacing rules live in the database, not in the repo.**
    - *Source:* `ADV` story lessons header.
41. **A no-memory opening suits a game about learning how a child acts.** The world reveals itself through choices; the true past is a menu the storyteller picks from only once the choices have earned it.
    - *Source:* `ADV` lessons 2026-11-10.
42. **Plan a steady start.** With no family scenes yet, keep one main path and a lighter tone until the family shows how they play.
    - *Source:* `ADV` story lessons 2026-11-10.
43. **Run a multi-step change on live family data one statement at a time, with a read-back.** Confirm first.
    - *Source:* `ADV` story lessons 2026-11-10.
