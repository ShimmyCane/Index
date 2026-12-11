# English Class: convo v0.1

Tagline: Reading and Writing with AI

Clarifying questions for Jimmy. Answer inline.

## Round 1: Who and what

1. **Who will use this?** The schematic is written for one adult learner. Is that you alone, or will others (family, a student, a group) use it too?
2. **Core action:** Is the first build a diagnostic intake (Module A), a daily drill, or a draft critique? Which one should the MVP do first?
3. **Track:** Neither Track A (family play) nor Track B (studio design) fits this cleanly. Option 1: a new Track C (personal learning, text-first, no game controls). Option 2: treat it as Track B with a plainer palette. Which do you prefer?

## Round 2: Data and persistence

4. **Storage for the MVP:** Device only (localStorage / IndexedDB), or a local SQLite applet as the schematic's Phase 1 says? A web page with no server can't use SQLite directly, so this decides the stack.
5. **Supabase later:** Should the Phase 3 hosted database use the Family Supabase project, the Architecture one, or a new project? (Skipped for now; no database is created until this is decided.)

## Round 3: Interaction

6. **Feedback notes:** Does the first build need the Notes for improvement box (`/feedback-notes`)? It is useful if others will test it.
7. **Controls:** None expected, since this is not a game. Confirm?

## Notes for Claude

- Private material (the learner's own profile, drafts, and personal observations) stays out of this repo. Convo files are public, so only design answers go here.
- Schematic `Status` stays at `idea` until the MVP is decided.
