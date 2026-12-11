---
name: super-bass-writes
description: "Gate writes to the Super Bass Supabase table: ask once per session before any write, and ask again for every delete, drop or truncate. Reads run freely. Use before any insert, update, delete or drop on Super Bass."
argument-hint: "<project and table>"
---

The source of truth for this skill is `02 Refs/Skills/super_bass_writes.md`.

1. Read `02 Refs/Skills/super_bass_writes.md` in full.
2. Follow it exactly: find the target, classify each statement, ask once for the session write grant, and ask every time for a delete, drop or truncate.
3. Arguments passed to this skill: $ARGUMENTS
