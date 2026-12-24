# Drawing on Vellum V1.7.0 (archive)

A frozen copy of build 1.7.0, made 2026-12-24 before the 2.1.0 rewrite. Open `v1.7.0/index.html`.

- **Do not develop here.** Fix a fault only if V1.7.0 stops opening or could harm saved work.
- **Same projects.** It reads and writes the same device storage and the same database as the current version, as V0.12 does.
  So a newer version may add fields to a sheet, but must not rename, remove or change the meaning of one V1.7.0 uses.
- **Complete.** Its scripts, styles, `vendor/` and `splats/` are its own copies, so a change outside this folder cannot break it.
- **Only these lines differ from 1.7.0,** all in `index.html`: the title, the heading, the back arrow, the links to V0.12 and the ideas page, and the "This is V1.7.0" note.
- **The reference for the rewrite.** What it does is written down in `../rewrite/features/`.
- Tests: `tests/smoke_v170.js` in the project folder. Commit of the original: `de1e0da`.
