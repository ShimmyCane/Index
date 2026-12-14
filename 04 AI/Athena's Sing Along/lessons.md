# Athena's Sing Along: lessons

(nothing yet)

- 2026-12-14: Piano Companion's pitch reader stops near 1000 Hz and rounds to a semitone once per onset; reuse its mic, cue and circle code but rewrite pitch for singing. Its count-in tick leaked into the mic: use a silent count-in.
- 2026-12-14: YIN at 1024-sample frames and hop 1024 tracks a take in a fraction of a second in plain JS; a threshold of 0.15 plus clarity >= 0.8 and a level gate relative to her own peak kept soft voices and rejected silence. Fold errors to the nearest octave and report an octave slip in words, so a parent singing along does not look "wrong".
- 2026-12-14: A re-render on textarea `change` swallowed the next tap on an iPhone-size touch test (the button was replaced between touch start and end). Do not rebuild cards on blur.
- 2026-12-14: The mic path can be tested headless with Chromium's fake audio device and a looped wav (`--use-file-for-fake-audio-capture`); place the phrase after the count-in and guide time so the take catches it.
- 2026-12-14: A silent count-in that ends before the guide plays does not read as a countdown to recording. Put the visible 3-2-1 right before the recording starts (after the line), and check the order in a headless run.
