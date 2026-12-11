---
name: clean-up-databases
description: "Clean up the two live Supabase databases (Family and Architecture): check security advisors and unused objects, register every table in app_table_registry after reviewing repo requirements, and fix the flagged privacy and status items in the linked repos. Nothing is dropped or deleted without a go-ahead. Use when asked to clean up databases, or after a monthly checkup flags items."
---

The source of truth for this skill is `02 Refs/Skills/clean_up_databases.md`.

1. Read `02 Refs/Skills/clean_up_databases.md` in full.
2. Follow it exactly, applying the conventions in the root `CLAUDE.md`.
3. Arguments passed to this skill: $ARGUMENTS
