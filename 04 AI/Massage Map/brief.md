# Massage Map: brief

**State (2026-11-25):** build 0.1.0 is in `03 Projects/Massage Map/` (index.html, css/, js/). Home page tile added. Smoke test: no JavaScript errors, no horizontal scroll at 390, 768 and 1280 widths, film runs.

**Decided:** Track A, family play. Foot first. Two technique sets: EN touch techniques and 中文 Tui Na handling on acupoints. Realistic figures are wanted (male and female, Asian body reference), so drawing studies come before the final look. Ratings are 1 to 5 stars for Ying and Jimmy. Only one "not medicine" line, on the front page.

**Not built:** realistic figures, children's figures, family sign-in and tables, EN sources and videos, WHO check of acupoint positions.

**Verified vs unverified:** acupoint names and approximate locations come from secondary sources (trial protocol table, WHO-standard mirror); not checked against the WHO text. Tui Na handling names are from general sources; the foot-specific mapping is an assumption. Drawings are placeholders.

## 2026-11-28: more spots (back, hand, leg)
- Added 9 back, 7 hand and 4 leg spots as names (`mm_parts`, now 84 rows) and as pixel positions on the picture plates (`js/geometry.js`, `MM.pointsPx`). `js/dots.js` `spotsOf` now reads those positions.
- Checked by eye on the rendered plates (back, hand, leg). Positions are approximate. Still to do: a close check of each back and leg dot, and the foot muscles and tendons (step 3 of the plan).
