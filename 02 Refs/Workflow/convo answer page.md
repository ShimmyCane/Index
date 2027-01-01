# Convo answer page

How a decision round gets answered: as a page, not inline. The convo file stays the record.

## When to use it

A round with several decisions, each with a few sensible options. Use plain inline answers for a single open question.

## Complex rounds

Always use the answer-form file and copy and paste (2027-01-01), even under 5 questions (`--force`). This replaces the published page unless a child answers or Jimmy asks for one.

## Five or more questions

Always also write a self-contained HTML answer form beside the convo file (`02 Refs/Skills/scripts/convo_html.py`). Jimmy opens it, taps Copy answers and pastes the text into the chat. Details in `02 Refs/Skills/convo_applet.md`.

## Steps

1. **Write the round in the convo file first**, as usual (`convo vX.Y.md`), with a recommended answer for each question.
2. **Build the answer page** as a published artifact (a plain page with `db` and `user` capabilities):
   - one card per question, with the question, its context, the pre-set options (recommended one marked "Suggested") and an "Other, in my own words" option with a text box;
   - each answer saves as one document in the `answers` collection, named `q1`, `q2` and so on, with `choice`, `other` and `at`;
   - if the viewer can't write (`user.can("data.write")` is false), show the answers read-only.
3. **Share it privately** with the owner and say so.
4. **Read the answers back** with `ArtifactData` (`list` on the `answers` collection) once Jimmy has answered.
5. **Copy them into the convo** under a new "Answers" section, with the date and the page link. Keep the choice label and the wording of any "other" answer exactly as written. Don't rewrite the questions.
6. **Note any answer that differs from the suggestion**, and what that changes.

## Rules

- The convo file is the record. The page is a way to answer. Never leave answers only in the database.
- Don't change a question after it has been answered. Start a new round instead.
- No personal details in the answer text beyond what goes in the convo.
- Check the store is reachable before saying the page works. An empty collection is a normal result, not a failure.

## Origin

Future Architect round 5 (2026-12-01). Jimmy: "I love this approach."
