# Index (main website): brief

**Goal.** The nursery home page: a hub of tiles that link to each project.

**State (2026-11-25, fifth round).** `index.html` holds content only; styles and eight scripts are in `03 Projects/Index/`. Geometric shows four across on a laptop. Every tile has a favourite heart. Reorder (drag within a category) works in all styles but Bauhaus, which has its block editor with a Picture button and a different picture per section. Polygonal Masonry is a heavily interlocked wall with pale category seams. Merged to `main` on 2026-11-25 together with pull requests #278 to #280, which had changed the old single-file page; #279's switch was moved into `nursery-order.js`, and the QC keynotes tile is a plain triangle.

**Voronoi (2026-12-28).** New default style: cell area follows opens on this device (`js/visits.js`, `index-visits`); category pages don't count opens. Hearts hidden until ⚙️ Hearts is on. Checked in headless Chromium at 1280, 820, 390 and 320 wide; not on a real iPad or Safari. `index_summary.html` not rebuilt.

**Category pages (2026-12-23).** Each home section heading links to `categories/<slug>.html`: Games, Learning, Family, Architecture, Nursery. Generated from `index.html` by `03 Projects/Index/tools/build_categories.js`; `.github/workflows/index-categories.yml` rebuilds and commits them on every merge to `main`. Each category has its own background in `css/categories.css` and a ⚙️ Pattern or Plain choice (`cat-bg`). Asked by Jimmy: a shareable games-only page without the family or architecture tiles.

**Architecture.** Static page, no build. Device storage only: `index-style`, `nursery-clicks`, `index-order`, `index-favs`, `index-ship-v1`. Human-only: change on request.

**Verified (category pages).** Headless Chromium at 390 and 1366 wide: no page errors, no horizontal scroll, every local link resolves, ⚙️ panel opens and switches the background.

**Verified.** Headless Chrome across widths for all styles; mouse and touch tests for hearts, reorder, pictures and the editor.

**Not verified (category pages).** The CI commit on `main`, a real phone, and whether the summary page (`index_summary.html`) needs rebuilding (not rebuilt this round).

**Not verified.** A real iPad or Safari; the published Pages site; Jimmy's eye on this round.

**Interpretations to confirm.** "Little boundaries are the categories" was built as a wider pale seam between categories, with no category names in the wall.

**Open.** The ⚙️ label "Reorder & favourites" sits beside a separate Reorder button and hearts; suggested new name: "Sort Nursery by visits" (not changed).

**Known.** Saved choices don't travel between devices. Heart tap area is 34 px. A section already arranged by hand keeps its saved places when the picture design changes (Start over shows the new one). `SHAPES` in `nursery-order.js` is unused.

**Next (ideas, not asked).** Show favourites together; category names on the wall; sync across devices (needs a database).
