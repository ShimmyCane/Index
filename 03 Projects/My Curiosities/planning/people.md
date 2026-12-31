# Personal profiles are not here

This repo is public. Profiles, observations and personal plans live in the family database (tables starting `mc_`, designed in `../supabase/001_mc_tutor.sql`), decided on 2026-12-22.

| Layer | Holds | Who can read it |
|---|---|---|
| The app | a profile in kind words, chosen topics, rooms, prompts, answers, finished things | anyone in the family who is signed in |
| The tutor | observations, plans, run notes | no browser at all: only the tutor's own sessions, from the back end |

**Why two layers.** The family shares one sign-in, on the children's devices too. The database cannot tell a parent from a child, so working notes sit where that sign-in cannot reach.

**What an observation must carry:** what kind it is, whether it was said, seen or guessed, how sure, where it came from, and its date.

**Write every line as if the person will read it,** because one day they should.

**Status:** the tables are designed and tested on a local copy. They are now in the live database (seen 2026-12-31).

A working copy may sit in `../private/` on one machine. That folder is never committed.
