# Massage Map: todo

Open items from testers' notes. Status is checked against the code on the date shown. Questions for Jimmy are in `convo/convo v0.3.md`.

## 2026-11-29 (notes saved on the device, read from a screenshot of the ⚙️ panel)

- [ ] **Neck views:** more neck views to map (Jimmy, "I'm going to start testing and mapping them"). Not built; Jimmy is mapping the points himself. No build needed yet.
- [ ] **Links per spot:** move the links to the bottom of each note, add a summary, and list 3 to 5 links for each spot (`map side.BL63`). Not built: the panel shows generic search links only (`js/dots.js` around line 217). Waiting on convo v0.3 Q2.
- [ ] **Learning links for each head/neck position** (`map head.splenius`): wiki, blog or other pages to learn from, filtered for a beginner. Not built. Waiting on convo v0.3 Q2.
- [ ] **New skill "Review Massage Areas [for Ying] [for Jimmy]"**: AI explains the marked areas and why they felt good. Not built, and no skill exists. Waiting on convo v0.3 Q3.
- [ ] **Mirror back points** (`map`, Back plate): points on the left and right of the back may differ, so mirror them. Not built. Waiting on convo v0.3 Q4.
- [ ] **Add a point anywhere** (Ying, `map sole.KI1`): click the image to add a point with a description, the person, notes and an XY location, like the existing spots. The XY locations go in the database, and future AI must be able to review the added points. Not built. Waiting on convo v0.3 Q5 and Q6.
- [ ] **Panel footer text** says the family database is "this device only, until family sign-in is built". Stale or not? Waiting on convo v0.3 Q7.

## Known gaps in this review

- Ying's note is now read in full (from the second screenshot). Nothing left unread from this round.
- The notes live on the device only. `mm_members` has no rows, so nothing reaches `mm_feedback` yet. Their ids are not known, so none can be marked done.
