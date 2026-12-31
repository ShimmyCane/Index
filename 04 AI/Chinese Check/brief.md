# Chinese Check: brief

**Moved 2026-12-31** to `ShimmyCane/Chinese-Character-Strokes` (`check.html`, `tools/lesson/`, design in `research/chinese-check.md`). The text below is history.

0.3.0 (2026-12-31). A placement check for the Chinese curriculum, recorded talk tasks, and a whole-lesson recorder with an offline report tool. No database; results are copied by hand.

- **Page:** `lesson.js` records in 5-second pieces and keeps them in IndexedDB until the grown-up confirms the file.
- **Tool:** `tools/lesson.py` = voices (sherpa-onnx, pyannote, 3D-Speaker), words (SenseVoice), then analysis on plain text. The models come from the sherpa-onnx GitHub releases; Hugging Face is not needed.
- **Verified:** page in Chromium at 390, 820 and 1280 px with a fake microphone; analysis against hand counts; the whole tool on a synthetic three-voice lesson with the network off.
- **Not verified:** iPad Safari, a real 30-minute recording, a real child's voice, more than one real child, real overlap and room noise.

Next: record one real lesson and compare the draft with what a fluent adult hears; try it with a child; have a Chinese teacher review `items.js`; answer `convo v0.1`.

## Lessons to apply
See the schematic (F7, F2, L1, L17, P2, H9, H10, T3).
