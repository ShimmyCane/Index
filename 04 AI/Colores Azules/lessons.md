# Colores Azules: lessons

- **Cached data files hide new blends (convo v0.3).** A returning browser kept an old colour-data file, so new blends did not show. Fix: load data files with a version query (`data/colour_modes.js?v=3`) and bump it with each change.
- **Palettes from fixed rules feel arbitrary until they are anchored.** Five fixed harmony patterns did not reflect Jimmy's kept blues. Next step: anchor palettes on kept colours (see `tools/anchor_policy.py`).
