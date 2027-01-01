# Convo applet (answer a convo round on a page)

Purpose
Turn one round of a convo file into an answer page that people can tap and type on, instead of editing the file inline. The convo file stays the record. This skill builds the page, reads the answers back, and copies them into the convo. It follows `02 Refs/Workflow/convo answer page.md`, which is the rule set; read it first.

When to use
- A convo round has several questions, or a child is the one answering.
- Jimmy asks for an applet, an answer page or a way to answer a convo on a page.

Five or more questions: the answer-form file (added 2026-12-21)
When a convo round has **5 or more questions**, always hand Jimmy a self-contained HTML answer form he can open, fill in and paste back into the chat. Do this by default; do not wait to be asked, and do not rely on a published page or a database.
1. Write the round in `convo vX.Y.md` first, in the format `convo_html.py` reads: `N. **Title:** question`, then indented `- option` lines, `[multi]` in front of an option for pick-many, `(suggested)` at the end of the recommended one, and a `## What I found first` bullet list.
2. Run `python3 "02 Refs/Skills/scripts/convo_html.py" "03 Projects/<Project>/convo/convo vX.Y.md"`. It writes `convo vX.Y.html` next to the convo file. Under 5 questions it writes nothing: ask in chat.
3. Tell Jimmy the file path (inside the working folder so the app can open it) and the three steps: open it, tap **Copy answers**, paste into the chat.
4. The form works offline and saves on the device as he goes. It has a suggested tag, an "Other, in my own words" box per question and "Not sure yet" by default. It needs no sign-in.
5. When the pasted answers arrive, copy them into a new `convo vX.Y+1.md` under "Answers", exactly as pasted, and note any that differ from the suggestion. Never edit the question file. Commit the `.html` with the convo (it holds questions only, no personal data).
The published-page route below (steps 1 to 10) is for rounds that need saved answers on a shared page, for example when a child answers.

Complex rounds (added 2027-01-01)
Jimmy: "For these complex convo questions, let's always use html and copy and paste method." A round is complex when its questions need context, have options to weigh, or are several at once, even under 5. Use the answer-form file for it (add `--force` under 5), not questions in the chat and not a published page. A single simple question can still be asked in chat.

Command
`/convo-applet <Project> [vX.Y]`. With no version, use the latest `convo vX.Y.md` in `03 Projects/<Project>/convo/`.

Steps
1. **Read the round.** Read the convo file in full. List each question with its number, its title (the bold part), its text, any options written under it, and any suggested answer. Keep the wording exactly as written. Do not edit the questions.
2. **Check the form of each question.**
   - Has options: show them as large buttons. Mark the suggested one "Suggested" if the convo gives one.
   - Always: a text box for "Other, in my own words" (or the answer in full, if there are no options), and a "Not sure yet" button.
3. **Read the tool rules first.** Call `guide` with topic `pages`, and `describe_capabilities` with capability `db`. Use only what they say.
4. **Build one self-contained page** (one HTML file, inline CSS and JS, no outside files):
   - a title and a short line: "Answer what you can. 'Not sure yet' is a fine answer."
   - one card per question: the number, the title, the text, the option buttons, the text box, "Not sure yet", and a Save button with a "saved at" time;
   - a "Copy answers" button that builds the convo text (see step 7), inside a click handler, with a fallback that selects the text if the clipboard is refused;
   - if `claude.use("db")` resolves `null`, say "Saving is not available in this view. Use Copy answers." Never fake a save.
   - keep it kid-friendly: large touch targets (48 px at least), short text, pastel colours, bold 2.5 px borders, a simple offset shadow.
5. **Store each answer** as one document, `answers/q1`, `answers/q2` and so on, with `choice`, `text`, `notYet` and `at` (an ISO time stamp). Default db rules are enough: signed-in people read, editors write. Do not write personal details (emails, addresses, school, health) into the page or the store.
6. **Publish, then declare.** Publish the new page, then declare the `db` capability on it. If the declared page needs its code to run again, publish that code once more.
7. **Share.** The page is private to its owner. Say so, and say that Jimmy shares it from its page on claude.ai if others should answer. Do not change sharing from here.
8. **Read the answers back** (`db_query` on the `answers` collection, or `db_get` for one id). An empty collection is a normal result, not a fault.
9. **Copy them into the convo** under a new section `## Answers (<date>)`, with the page link. For each question, write `   - Answer: <choice>. <text>` (or `Not sure yet`), and keep any "Other" text exactly as typed. Do not change the questions. Note any answer that differs from the suggestion, and what that changes.
10. **Privacy check.** Convo files are public. Run `privacy_check` on the convo before committing. If an answer carries a personal detail, leave it out of the convo and ask Jimmy.

Rules
- The convo file is the record. Never leave answers only in the database.
- Never edit a question after an answer exists. Start a new round as `convo vX.Y+1.md`.
- Never compact or rewrite an old convo.
- Check the store is reachable before saying the page works, by reading one answer back after a test save.
- Say what was not checked (for example, the in-app save path on the iPad), in the final message.

Lessons this comes from
- W1 Clarify before building; W20 Feedback as numbered wishes, one convo file per round; W21 Versioned convo files, never compacted (`04 AI/lessons_index/details.md`).
- Future Architect round 5: the answer page; Jimmy: "I love this approach" (`convo answer page.md`).
