# Athena's Sing Along: lessons


- 2026-12-14: Piano Companion's pitch reader stops near 1000 Hz and rounds to a semitone once per onset; reuse its mic, cue and circle code but rewrite pitch for singing. Its count-in tick leaked into the mic: use a silent count-in.
- 2026-12-14: YIN at 1024-sample frames and hop 1024 tracks a take in a fraction of a second in plain JS; a threshold of 0.15 plus clarity >= 0.8 and a level gate relative to her own peak kept soft voices and rejected silence. Fold errors to the nearest octave and report an octave slip in words, so a parent singing along does not look "wrong".
- 2026-12-14: A re-render on textarea `change` swallowed the next tap on an iPhone-size touch test (the button was replaced between touch start and end). Do not rebuild cards on blur.
- 2026-12-14: The mic path can be tested headless with Chromium's fake audio device and a looped wav (`--use-file-for-fake-audio-capture`); place the phrase after the count-in and guide time so the take catches it.
- 2026-12-14: A silent count-in that ends before the guide plays does not read as a countdown to recording. Put the visible 3-2-1 right before the recording starts (after the line), and check the order in a headless run.
- 2026-12-14: Script links kept `v=0.1.0-6` while the app said 0.1.6; a phone could run old code and nobody could tell. Every link now carries the app's version, and the page's tint changes each build.
- 2026-12-14: A take with a steady low hum was scored as "an octave lower" and praised as "held the whole time". Before scoring, a take must have most of its voiced frames near the line; otherwise say it did not match. Open: not built yet.
- 2026-12-14: Gates ask only for serious edits. The Supabase hook asks for DELETE, TRUNCATE, DROP, ALTER, REVOKE and row-level security changes; routine reads and writes run unprompted.


- 2026-12-15: A lead-in before the first note: keep one clock in song time (0 = first note, negative during the lead-in) and convert the take once, at the cut. Trail, scoring and playback then need no extra offsets.
- 2026-12-15: A "no time bar" value of -1 looks like a real time in a lead-in. Use null for "none".
- 2026-12-15: Drag a bar by whole keys against a scale fixed at pointer-down, and flag a drag so the click that follows does not also start playback.
- 2026-12-15: The page must treat a refused database host as offline: the version log shows its last copy and nothing alarms the singer.
