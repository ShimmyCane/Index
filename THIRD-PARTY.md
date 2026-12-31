# Third-party code and data

A **running record** of third-party code, fonts, data and services used by projects built in this nursery. A row stays after its project graduates. Updated 2026-12-25.

## Hub and spoke: what the licence covers

This repository is a hub. Its home page (`index.html`) links out to many separate sites and repositories (the spokes).

- The GNU General Public License v3.0 in `LICENSE` applies to **this repository**.
- It **does not necessarily apply to the linked repositories or sites**, including projects that started here and moved out. Each one is governed by whatever licence and notices it carries itself. A link from this page grants no licence, and a repo with no licence file should not be assumed to be open for reuse. Check that repo.
- Third-party components keep their own licences wherever they are. Where a file is third-party, its licence applies to that file. Per-file licence headers are not added to every file.
- Files copied from this repository stay under the terms they had here (git history is part of this repository).

This list covers components that passed through the nursery. It does not cover what a linked repo added after it left, or linked sites that were never built here.

**Where** gives the folder under `03 Projects/`. **Now** is "Nursery" if the files are here today, otherwise the repo the project moved to. The last nursery copy is in git history.

## Bundled code, fonts and data

| Component | Licence | Source | Where | Now |
|---|---|---|---|---|
| three.js r160 (0.160.0) | MIT | https://github.com/mrdoob/three.js | `vendor/three` in `ShimmyCane/Drawing-on-Vellum` (2.1.0, licence file included); also `v1.7.0/vendor/three` and `v1/vendor/three` in the Index history | Moved to `ShimmyCane/Drawing-on-Vellum` |
| Spark 2.4.0 (`@sparkjsdev/spark`, splat renderer), bundled with three.js 0.187.0 | MIT, MIT | https://github.com/sparkjsdev/spark, https://github.com/mrdoob/three.js | `v1.7.0/vendor/spark` in the Index history only (licences: `LICENSES/`; bundle copied from `ShimmyCane/Shimmy-Splat-Scan`). Not used by 2.1.0 | Left with the 1.7.0 archive in the Index history |
| three.js r160 (0.160.0) | MIT | same | `Make 3D/vendor/three` and `V1/`; `Make-3D x Construct/vendor/three` and an archived copy; `Growth/vendor`; `Paper Again/vendor` | `ShimmyCane/Make-3D`, `ShimmyCane/Make-3D-x-Construct`, `ShimmyCane/Growth` (with Paper Again) |
| three.js r128 | MIT | same | `Athena's world/lib`; `Generate Clouds/js/vendor`; `Mind Palace/js/vendor` | `ShimmyCane/Athena-s-world`, `ShimmyCane/Generate-Clouds`, `ShimmyCane/Mind-Palace` |
| three.js 0.150.1 (classic `build/three.min.js`) | MIT | https://github.com/mrdoob/three.js | `Felix dice game/vendor` (licence: `THREE-LICENSE.txt`) | Nursery |
| supabase-js 2.45.4 (bundled) | MIT | https://github.com/supabase/supabase-js | `Make 3D/vendor/supabase`; `Make-3D x Construct/vendor/supabase` | `ShimmyCane/Make-3D`, `ShimmyCane/Make-3D-x-Construct` |
| Hanzi Writer 3.7.3 | MIT | https://github.com/chanind/hanzi-writer | Chinese Check, moved to `ShimmyCane/Chinese-Character-Strokes` (licence there) | Moved |
| Stroke data for 18 characters from `hanzi-writer-data` 2.0.1 (Make Me a Hanzi) | Arphic Public License | https://github.com/chanind/hanzi-writer-data | Chinese Check, moved to `ShimmyCane/Chinese-Character-Strokes` `data/check-strokes.js` | Moved |
| marked 12.0.2 | MIT | https://github.com/markedjs/marked | `Adventure/lib` | `ShimmyCane/Adventure` |
| LXGW WenKai subset (copy) | SIL OFL 1.1 | https://github.com/lxgw/LxgwWenKai | `Chinese Worksheets/templates/template_c/wenkai-subset.woff2` | `ShimmyCane/Index` |
| Stroke shapes from `hanzi-writer-data` (Make Me a Hanzi) and an LXGW WenKai subset, embedded in worksheet PDFs | Arphic Public License; SIL OFL 1.1 | https://github.com/chanind/hanzi-writer-data, https://github.com/lxgw/LxgwWenKai | Ying's template PDFs, `print/` | `ShimmyCane/Chinese-Character-Strokes` |
| Hanzi Writer 3.7.3 | MIT | https://github.com/chanind/hanzi-writer | `Chinese Character Sudoku/js/vendor`; `中文笔画/js/vendor` | `ShimmyCane/Chinese-Character-Sudoku`, `ShimmyCane/Chinese-Character-Strokes` |
| Stroke data from `hanzi-writer-data` 2.0.1 (Make Me a Hanzi, derived from Arphic fonts) | Arphic Public License | https://github.com/chanind/hanzi-writer-data | The same two projects, subsets only | the same two repos |
| LXGW WenKai 1.7.0 (font subset) | SIL OFL 1.1 | https://github.com/lxgw/LxgwWenKai | The same two projects, `assets/fonts` | the same two repos |
| kokoro-js 1.2.1 | Apache-2.0 | https://github.com/hexgrad/kokoro | `Voice/lib` (the bundle includes its own dependencies) | `ShimmyCane/Voice` |
| kokoro-js 1.2.1 (copy) | Apache-2.0 | https://github.com/hexgrad/kokoro | `Listen to Dad/lib` and `Listen to Dad/js/live.js`, `live_worker.js` (copied from `Voice`) | Nursery |
| pdf.js (pdfjs-dist) 3.11.174 | Apache-2.0 | https://github.com/mozilla/pdf.js | `QC keynotes/vendor` | `ShimmyCane/QC-keynotes` |
| pdf.js (pdfjs-dist) 3.11.174 | Apache-2.0 | https://github.com/mozilla/pdf.js | `vendor/pdfjs` in `ShimmyCane/Drawing-on-Vellum` (2.1.0, licence file included); also `v1.7.0/vendor/pdfjs` in the Index history | Moved to `ShimmyCane/Drawing-on-Vellum`
| pdf-lib 1.17.1 | MIT | https://github.com/Hopding/pdf-lib | `QC keynotes/vendor` | `ShimmyCane/QC-keynotes` |
| Natural Earth 1:50m land (via `world-atlas` 2.0.2) | Public domain (Natural Earth); `world-atlas` is ISC | https://www.naturalearthdata.com and https://github.com/topojson/world-atlas | `Felix Continents/js/coast.js` | `ShimmyCane/Felix-Continents` |
| Historical boundaries (aourednik/historical-basemaps) | GPL-3.0 | https://github.com/aourednik/historical-basemaps | `Felix Continents/js/history_geo.js` | `ShimmyCane/Felix-Continents` |
| Andika (Latin subset, 400 and 700; via `@fontsource/andika`) | SIL OFL 1.1 | https://github.com/silnrsi/font-andika | `Science Pool/fonts` (licence file included), embedded in the worksheet HTML and PDF | Nursery |
| Gray's Anatomy 1918 plates 378, 409, 415, 437, 442, 444 and 446 (scans, by Henry Vandyke Carter) | Public domain | https://commons.wikimedia.org/wiki/File:Gray378.png and the same pattern for the others (see `plates/CREDITS.md`) | `Massage Map/plates/` | Nursery |
| Tone.js 15.1.22 (build includes standardized-audio-context and automation-events, MIT; tslib, 0BSD) | MIT | https://github.com/Tonejs/Tone.js | `research/synthesizer/vendor/tone` in `ShimmyCane/Felix-skittle-piano` | Moved to `ShimmyCane/Felix-skittle-piano` |
| ZzFX 1.4.0 (micro build) | MIT | https://github.com/KilledByAPixel/ZzFX | `research/synthesizer/vendor/zzfx` in `ShimmyCane/Felix-skittle-piano` | Moved to `ShimmyCane/Felix-skittle-piano` |
| Salamander Grand Piano V3 samples, 12 notes, by Alexander Holm (MP3 copies from npm `@audio-samples/piano-mp3-velocity8` 1.0.5) | CC BY 3.0, credit required | https://archive.org/details/SalamanderGrandPianoV3 | `vendor/salamander` in `ShimmyCane/Felix-skittle-piano` (see `CREDITS.md`) | Moved to `ShimmyCane/Felix-skittle-piano` |
| CC-CEDICT dictionary (from npm `cedict-json` 1.3.20251213), cut into 64 files | CC BY-SA 4.0, credit required | https://cc-cedict.org and https://www.mdbg.net/chinese/dictionary?page=cc-cedict | `Critical Chinese Reader/data/dict` | Moved to `ShimmyCane/Critical-Chinese-Reader` |
| OpenCC character table, traditional to simplified (from `opencc-python-reimplemented` 0.1.7) | Apache-2.0 | https://github.com/BYVoid/OpenCC | `Critical Chinese Reader/data/dict/ts.js` | Moved to `ShimmyCane/Critical-Chinese-Reader` |
| pinyin-pro 3.29.5 | MIT | https://github.com/zh-lx/pinyin-pro | `Critical Chinese Reader/vendor` (licence: `LICENSE-pinyin-pro.txt`) | Moved to `ShimmyCane/Critical-Chinese-Reader` |
| pdf.js (pdfjs-dist) 3.11.174 | Apache-2.0 | https://github.com/mozilla/pdf.js | `ShimmyPDF/vendor/pdfjs` (licence file included) | Nursery |
| pdf-lib 1.17.1 | MIT | https://github.com/Hopding/pdf-lib | `ShimmyPDF/vendor/pdflib` (licence file included) | Nursery |
| three.js r160 (0.160.0) | MIT | https://github.com/mrdoob/three.js | `ShimmyPDF/vendor/three` (licence file included) | Nursery |

## Loaded from the internet when a page runs (not stored here)

| Component | Licence or terms | Used by | Now |
|---|---|---|---|
| Google Fonts: Quicksand | SIL OFL 1.1 | Massage Map | Nursery |
| Google Fonts: Quicksand, Orbitron, Patrick Hand (not every page uses all three) | SIL OFL 1.1 | Adventure, Better Parenting, Felix Maze, Felix Stickers, Mind Palace, Our Family Compass | each project's own repo |
| Google Fonts: Quicksand, Patrick Hand (English Class) | SIL OFL 1.1 | English Class | Moved to `ShimmyCane/English-Class` |
| Google Fonts: Andika (English Class) | SIL OFL 1.1 | English Class | Moved to `ShimmyCane/English-Class` |
| Project Gutenberg public-domain texts (English Class reading passages: Austen, Doyle, Defoe; see content/sources.json) | Public domain (US); check local rules | English Class | Moved to `ShimmyCane/English-Class` |
| three.js 0.170.0 (unpkg) | MIT | Felix Continents | `ShimmyCane/Felix-Continents` |
| supabase-js 2.45.4 (jsDelivr) | MIT | Adventure, Expansion Wars, Felix Maze | each project's own repo |
| Open-Meteo APIs (weather, air, marine, archive, geocoding) | The provider's terms; credit required (https://open-meteo.com) | Generate Clouds | `ShimmyCane/Generate-Clouds` |
| OpenStreetMap tiles | Data under ODbL; tile usage policy and credit apply | Generate Clouds | `ShimmyCane/Generate-Clouds` |
| NASA GIBS Earth imagery | NASA's data use terms (https://earthdata.nasa.gov) | Generate Clouds | `ShimmyCane/Generate-Clouds` |

Projects that sign in also call a hosted Supabase service.

## Models used to make files

| Model | Licence | Used for | Now |
|---|---|---|---|
| Kokoro-82M (weights not stored here) | Apache-2.0 | Recorded narration in Voice, Adventure and Felix Gear Wars | each project's own repo |

## Packages and models a tool asks the user to download (none stored here)

| Component | Licence | Used by | Now |
|---|---|---|---|
| sherpa-onnx (https://github.com/k2-fsa/sherpa-onnx) | Apache-2.0 | `ShimmyCane/Chinese-Character-Strokes` `tools/lesson/` | Moved |
| pyannote segmentation 3.0, ONNX conversion (sherpa-onnx releases) | MIT | same | Nursery |
| 3D-Speaker ERes2Net (https://github.com/modelscope/3D-Speaker) | Apache-2.0 | same | Nursery |
| SenseVoice small, by FunAudioLLM (https://github.com/FunAudioLLM/SenseVoice) | FunASR Model License 1.1: credit the source and keep the model name | same | Nursery |
| jieba (https://github.com/fxsjy/jieba) | MIT | same | Nursery |
| praat-parselmouth (https://github.com/YannickJadoul/Parselmouth) | GPL-3.0 | `ShimmyCane/Chinese-Character-Strokes` `tools/lesson/` | Moved |

## Ideas and methods credited (no code copied)

| Source | Their licence | Used by | Now |
|---|---|---|---|
| Construct, by Artyom Andreyev (https://github.com/rtmandreyev/construct) | Apache-2.0 | Make-3D x Construct: working method | `ShimmyCane/Make-3D-x-Construct` |
| sprite-stack-fighter (https://github.com/LeePillWoo/sprite-stack-fighter) | No licence found | Paper Airplanes x A-10 Warthog: ideas only | `ShimmyCane/Paper-Airplanes-x-A-10-Warthog` |

| The wooden ship-building toy by Alma Siedhoff-Buscher (Bauhaus, 1923; the designer died in 1944) | Design reference only | Home page, Bauhaus Blocks style (`Index/js/bauhaus.js`) | Nursery |
| Photos of Inca stonework in Cusco, The Peru Channel (https://theperuchannel.com/cuscos-12-angled-stone-reality-and-mythology/) | The site's own rights; looked at only, none copied or stored | Home page, Polygonal Masonry style (`Index/js/masonry.js`) | Nursery |

Test and build tools that are not shipped in a page (for example Playwright, ezdxf, Pillow and the TypeScript compiler) are not listed.

## Keeping this list

- Add a row in the same change that brings a component in. Keep the licence file with vendored code.
- Never delete a row. When a project graduates, change **Now** to its repo (`/graduate-project` step 8).
- Versions and licences are recorded from the files and credits in this repo's history; terms for the online services are summaries. Check the source before relying on them.
