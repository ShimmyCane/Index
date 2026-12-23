# Drawing on Vellum

- **Schematic:** `schematic.md` (design, how to test, files)
- **Brief:** `vision.md` (the owner's own words; do not rewrite)
- **Convo:** `convo/` (Q&A rounds, never compacted)
- **Database:** `database.json` (scripts in `supabase/`; applied 2026-12-22 and, for shortcut profiles, 2026-12-23)
- **Building the model from sheets:** `AI_BUILD.md` ("build my Vellum sheets", or a pasted **Copy for AI** block)
- **Tests:** `node tests/test_*.js` and `node tests/smoke*.js <screenshot dir>`, one file at a time
- **V0.12:** `v0.12/` is a frozen copy of 0.12.0 on the same saved data. Never edit it. Newer builds only add fields to a sheet; `node tests/smoke_v012.js` checks both ways.
- **A sheet's new parts** (back, wear, paper, test) live in `rect`; the table in `schematic.md`. Shading, ghosts and tests are never linework and never go to the AI.
- **Ideas and research:** `ideas/index.html` (sketches the owner picks from), `research/README.md`
- **Version log:** `version log.md`. Bump `BUILD` in `js/app.js` and every `?b=` in `index.html` together.
- **AI notes:** `04 AI/Drawing on Vellum/` (Claude's working folder)

The purpose is collaboration: a few sheets at a time, ask what is unclear, name sheets by their number.
