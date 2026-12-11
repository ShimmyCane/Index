# English Class: convo v0.10

Jimmy: "Continue with the core development: research, planning, and creating things to teach with."

## Research (kept from earlier rounds)
- Parent-teacher conferences: short, two or three specific goals, concrete home steps, a written follow-up (practitioner guidance; see convo v0.5 and the sources in the reply to Jimmy).
- Backward design: objectives first, then checks that test the same skill, then teaching. Formative checks change what happens next (Black & Wiliam; the effect sizes are smaller in later work).

## Planning
- `content/curriculum.json`: nine objectives. Four reading (literal, structure, tone, inference) and five writing (opening the claim, concrete detail, logic, economy, sentence variety). Each has a measure, a target, the materials that teach it, and a teaching move. Re-teach returns at 2, 7 and 30 days.

## Creating (drafted by the tutor, with checks)
- `content/passages_v1.json`: twelve public-domain passages (four each from Austen, Doyle and Defoe), each with four questions (literal, structure, tone, inference) and an answer key.
- Every key quotes the exact sentence it depends on. `tools/build_passages.py` refuses the build if a quote is not in the passage. It caught one mis-copied quote during this round, which is the check working.
- Built to `js/passages.js`. The applet does not use this set yet.

## Status and limits
- All 48 questions are drafted by the tutor, not yet spot-checked by a person. Mark them reviewed before the family uses them.
- The grade estimates on the passages are rough (lesson L14): they need calibration against a named reference before any passage is chosen by level.
- The rubric targets in the curriculum are starting guesses. They change after the first survey results.
