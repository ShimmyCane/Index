# Future Architect — convo v0.4 (2026-11-29)

Round 4 follows the round-3 MVP 0.2 work. Earlier rounds are not changed.

## Jimmy's requests

1. **Focus on the architect.** For each of the twelve scenarios, give fifty offshoots for the architect, and five for each of the other ten roles.
2. **Database sign-in and sync.** Create a sign-in to the architecture database. Sync the "what we missed" notes into it, and capture as much context as possible leading up to each note, so lessons can be tracked.

## What was done

- **Offshoots.** Twelve data files in `offshoots/`, one per scenario, each with 50 architect offshoots and 5 for each other role: 1,200 in total. The page shows the offshoots for the picked scenario and role, with a draw button.
- **Database.** Table `fa_notes` in the architecture project, owner-only through `platform_is_owner()`, anon revoked. Migration `fa_notes_owner_log`, tested in a rolled-back check: the owner sees rows, a signed-in non-owner sees none.
- **Sync.** Eight notes backfilled from convo v0.2, v0.3 and Jimmy's round-3 notes. Their context is reconstructed from the convo files and git, and is marked as such. They are not a live capture.
- **Page sign-in and save.** Email and password sign-in with the publishable key. Notes are saved with a trail of recent clicks and choices, plus a snapshot of stage, role, scenario, wrench and adventure state.

## Questions for round 4

**R4.1. Offshoot quality.** Read the architect set for one scenario. Are the offshoots too broad or too similar? Recommended: sample S1-1 and say which to cut or rewrite.

**R4.2. Owner sign-in.** The owner row exists, but the password for that account is not in this repo. Recommended: sign in on the page once, and say whether it works. If it does not, set or reset the password in the Supabase Auth dashboard.

**R4.3. Context depth.** The trail keeps the last 60 clicks and choices. Is that enough, or should it also hold the offshoot drawn and the wrench shown? Recommended: add both.

**R4.4. Lessons.** Once notes are in the database, should the next round add a lesson field and a status review, so each note can be closed as folded, done or open? Recommended: yes.

## Blind spots (round 4)

- The backfilled context is reconstructed, not captured live. Only notes saved from now on carry a true trail.
- The architect offshoots are one-sentence branches. None has been checked by an architect for practice realism yet.
