# English Class: lessons learned

Project-specific lessons, dated. General lessons are promoted to `04 AI/lessons_pool.md`.

## 2026-12-11 (round of work, build 2026-12-11-1 to -11)

1. **A sync that does nothing must say why.** Notes "were not saving" for a while because the sign-in had no family-member link, and the page showed nothing about it. The link is now checked and the page reports the reason. The check is in the status line after sign-in.
2. **Check the branch before every commit.** After a merge, a commit landed on local `main` by mistake. It was moved to a branch from the latest `main`, and local `main` was reset to match the remote. Run `git branch --show-current` before committing.
3. **Teaching material is checked by a build, not by eye.** The passage build refuses any key whose quote is not in its passage. It caught a mis-copied quote in the first set of questions.
4. **Gate content by age band.** Adult texts are never shown to children. Each passage has `band_for`, and a learner with no matching passage gets a "being prepared" note, not a substitute.
5. **Show one job per screen.** The first view for a new person shows a blurb, the name, age and three questions, with the parts list hidden. The parts list appears after set-up.
6. **Profiles come from one place.** The database view (`ec_people`) is the source. The device keeps only a cache per person. A local copy of a profile drifts from the database.
7. **Read the identity before linking it.** The one family login was linked to family members by user id, not by email. Confirm the id matches the intended person before writing the link.
8. **Mock at the network layer, by host.** The first mock used a path glob that matched nothing, so the page hit the real network and failed. Matching the host with a predicate fixed it.
9. **Check which file a style lives in.** Styles added to the HTML instead of the stylesheet did nothing; the phone screenshot showed it.
10. **Check script ids against the page before testing.** Replacing the header dropped the gear button. A test for missing ids found it before the browser did.
11. **Keep the family's notes as data.** Notes from the family are read, acted on, and marked done. Only the notes that were read are marked, and the ids are read back.
12. **Record each approval in the convo before acting.** "Yes" answers went into a convo file with their date, so later rounds can point to them.
13. **Environment changes drop secrets.** Moving a session to a new environment stops the old environment's network secrets. Read the leave statement before approving the switch.
14. **Public-domain sources need a title check and a licence line.** The pull script refuses a book whose title does not match, and every source records its licence.

## Open
- Live sign-in and saves from the page have not been tested from the build session. Check the newest build on the live page.
- Passage questions (24 new, 48 earlier) are drafted and need a person's check.
- Reading grade estimates are rough; calibrate before choosing passages by level.

## 2026-12-22 (Story steps, K-5)

1. **Keep lessons as data and generate the plan from it.** One JSON file drives the page and the printed lesson plans, so they cannot disagree.
2. **A browser test that plays every lesson** from the data file finds broken answers and tiles before a child does.
3. **For young children, put AI on the grown-up's side.** A copy-out coaching question with no name and no child's writing.

## 2026-12-23

1. **For reading work, keep the frame plain.** Colour, shape and stars competed with the words.
2. **Copy a working feature from the other repo before designing a new one,** and carry its research note with it.

## 2026-12-28

1. **A worksheet for a young reader is short.** Draw and circle first, a line or two of writing. Deeper questions belong to the grown-up, as talk.
2. **First drafts were too big.** Eight pages, then four with writing, then level 0 and 1 only. Ask the reader's age and stamina before making anything for a child.
3. **One data file per book.** Page, sheets and shelf come from it, so the next book is writing, not coding.
4. **A level check needs a stated rule** (on her own / with help / not yet), and says it is not a test.
5. **Second pass on facts and voice.** Gender-neutral "they" for a named story character confused a child's sentence; answers she is marked on must be checked against the book.
