# Colores Azules: brief

Track B (studio design). Owner: Jimmy. Status: build 29 (2026-11-30), a swipe-through palette builder for shades of blue.

## What it is
- Shows blues in rounds (16 at a time), swipe view, batches of 64, tournaments, and a palette of kept colours with names and hex codes.
- Pure colours as ROYGBIV families (12 shades each), blends of every pair, and palettes from seven harmony rules and four styles, scored and calibrated (20 palettes).
- Hearts (tap the lower-left corner of a tile), history, heat map, anchor policy (10% revisit, 90% explore).
- Settings (gear) holds the version log, export and sign-in.

## Decisions so far
- Owner only. Sign-in is to the Architecture Supabase project (`xabgankckrcuhcgdolrg`). Tables `ca_batches`, `ca_choices`, `ca_duels`, `ca_taste` (prefix `ca_`), owner-only via `platform_is_owner()`. Migration in `supabase/001_ca_tables.sql`, live.
- The page saves on the device first and syncs when signed in. Local storage keys all start `colores-azules-`.
- Photos are linked (Wikimedia search), not copied into the repo.
- Desktop: arrow keys and buttons as well as swipe and drag.
- Data files load with a version query (`?v=`) so a cached copy cannot hide a new file.

## Open
- Photo licences: which sources to start with (Wikimedia Commons, Unsplash, Instagram accounts).
- Tournament rules: how many winners per batch.
- Palette questions in convo v0.3 (anchor, styles, size, dominance, calibration, merge) are not yet answered.

## Graduation
- Checklist in `04 AI/graduations.md`. Target: repo `ShimmyCane/Colores-Azules` (default name, not yet confirmed), home section Architecture.
