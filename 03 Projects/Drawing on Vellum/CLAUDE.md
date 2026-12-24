# Drawing on Vellum

- **Schematic:** `schematic.md` (what it does, the folders, limits)
- **Before touching the code:** `rewrite/contract.md` (layers, records, what each part gives), then `node tools/check_architecture.js`
- **Brief:** `vision.md` (the owner's own words; do not rewrite)
- **Convo:** `convo/` (Q&A rounds, never compacted). The answers 2.1.0 is built from: `convo/convo v1.2.md`
- **What it must do:** `rewrite/features/*.feature`
- **Every change to a drawing** goes through `app.doc.change()`; **every action** is a `V.command` or `V.tool` with help words
- **Database:** `database.json`, `supabase/003_vl2.sql` (`vl2_` tables). The `vl_` tables belong to 1.7.0: read only
- **Building the model from sheets:** `AI_BUILD.md` ("build my Vellum sheets", or a pasted **Copy for AI** block)
- **Tests:** `tools/test_all.sh` (`--logic` for the quick ones); browser tests use `tests/page.js`
- **Scripts:** `tools/bump_version.js <version> <#tint> "what changed"`; `tools/look.js ops.json <dir>` (pictures of a model); `tools/cmu_wall.js` and `tools/stud_wall.js` (walls as operations)
- **What to build next:** ask the owner to press **Usage → Copy for Claude**
- **Construction:** `research/07_wood_construction`, `research/08_cmu_construction`; the owner's planning in `planning/wood`, `planning/cmu`
- **Never edit** `v0.12/` or `v1.7.0/` (frozen; they share the old saved data with each other, not with 2.1.0)
- **Ideas and research:** `ideas/index.html`, `research/README.md`, `rewrite/show_off.md`
- **Version log:** `version log.md`
- **AI notes:** `04 AI/Drawing on Vellum/` (Claude's working folder)

The purpose is collaboration: a few sheets at a time, ask what is unclear, name sheets by their number.
