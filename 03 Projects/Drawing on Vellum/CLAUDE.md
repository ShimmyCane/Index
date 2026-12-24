# Drawing on Vellum

- **Schematic:** `schematic.md` (design, how to test, files)
- **Brief:** `vision.md` (the owner's own words; do not rewrite)
- **Convo:** `convo/` (Q&A rounds, never compacted)
- **Database:** `database.json` (scripts in `supabase/`; applied 2026-12-22 and, for shortcut profiles, 2026-12-23)
- **Building the model from sheets:** `AI_BUILD.md` ("build my Vellum sheets", or a pasted **Copy for AI** block)
- **Tests:** `tools/test_all.sh` (`--logic` for the quick ones). `smoke_detail.js` also needs the `quick-detail` repo checked out
- **Scripts:** `tools/bump_version.js <version> <#tint> "what changed"`; `tools/look.js ops.json <dir>` (pictures of a model, cut and whole); `tools/cmu_wall.js` and `tools/stud_wall.js` (walls as operations)
- **Print sets:** `js/prints.js`; a page's trace is a sheet with `rect.leaf`, hidden when its page is not up (`V.prints.visible`)
- **Construction:** `research/07_wood_construction`, `research/08_cmu_construction`; the owner's planning in `planning/wood`, `planning/cmu`
- **V0.12:** `v0.12/` is a frozen copy of 0.12.0 on the same saved data. Never edit it. Newer builds only add fields to a sheet; `node tests/smoke_v012.js` checks both ways.
- **V1.7.0:** `v1.7.0/` is a complete frozen copy of 1.7.0, on the same saved data. Never edit it; `node tests/smoke_v170.js`.
- **The 2.1.0 rewrite:** `rewrite/` (options page, user report, Gherkin features, schematics, plan). Waiting for the owner's answers; do not build before them.
- **A sheet's new parts** (back, wear, paper, test) live in `rect`; the table in `schematic.md`. Shading, ghosts and tests are never linework and never go to the AI.
- **Ideas and research:** `ideas/index.html` (sketches the owner picks from), `research/README.md`
- **Version log:** `version log.md`. Bump `BUILD` in `js/app.js` and every `?b=` in `index.html` together.
- **AI notes:** `04 AI/Drawing on Vellum/` (Claude's working folder)

The purpose is collaboration: a few sheets at a time, ask what is unclear, name sheets by their number.
