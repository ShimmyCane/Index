# English Class: convo v0.6

Jimmy's corrected direction (2026-12-11), recorded as given. This replaces the lead-and-specialists proposal in v0.5.

## Direction
- **Subject:** English reading comprehension and writing. Nothing else in this round.
- **One tutor.** One strong AI tutor, not one per child and not a set of specialists. The tutor is an AI expert in reading and writing, not an extension of Jimmy. The tutor keeps learning: it reads and reviews current best practice, and revises its teaching from that.
- **Progress scoring.** The tutor scores progress against a rubric over time. The rubric in the repo (six axes) is the starting point; `ec_assessments` already stores the scores.
- **Hands-off later.** The framework is built now so that Jimmy can step back and the tutor can run and look after the work. Until then, Jimmy reviews.
- **Jimmy's own learning.** Working on this framework should also make Jimmy a better teacher: understanding the values and skills a good teacher needs, and practising them with the children. Record that as a thread in the convo, so the lessons learned are kept.

## What this changes
- No specialists and no per-child lead for now. The earlier `ec_tutors` idea is dropped.
- Tools (the applets, the critique loop, the rubric, the notes) remain the tutor's instruments.
- The tutor's charter describes teaching values (honesty, patience, no rewriting by default, what to do when a child is stuck), not a copy of a parent's approach.

## Guardrails for an autonomous tutor (proposal)
- Best-practice updates reach the tutor only through a reviewed content step, with a source for each change (lesson L2 and L3). The tutor does not change its own rules unreviewed.
- Every score and every change to the teaching is logged, so Jimmy can see what changed and why.
- The tutor says what it cannot check, and does not claim knowledge it has not sourced.

## Open for Jimmy
1. When the tutor runs without you, what should it send you, and how often: a weekly summary of scores and notes, or only when something needs you?
