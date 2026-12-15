# Athena's play along: version log

A separate page with its own engine (not the sing-along's files). Every build changes the version, the page tint and this log.

| Version | Build | Tint | What changed |
|---|---|---|---|
| 0.1.7 | 2026-12-15-8 | pale blue `#eaf7ff` | On the line, the note you hit lights up with its name (for example C4), green when on time, amber when close; each hit throws sparks; the tune flips in edge-on from the top as it enters; when free play stops, the recording shrinks into the line and fades |
| 0.1.6 | 2026-12-15-7 | pale blue `#e8f5ff` | Settings: Mic sensitivity (1 to 10). Higher hears quieter sounds, such as a piano across the room; lower ignores background noise |
| 0.1.5 | 2026-12-15-6 | pale blue `#e6f2ff` | Free play: the mic gate is lower (it missed a quiet piano), and the page shows what the mic hears (a level, and how many notes so far, or a hint to play closer); the recording is drawn as a reverse waterfall, each note rising from the hit line as it is played |
| 0.1.4 | 2026-12-15-5 | pale blue `#e2f4ff` | The top strip (song and heard row) is removed; the rain falls over 4 beats, so it slows and speeds with the tempo (about 2.4 s at 100 beats a minute, was 1 s); notes are wider; while idle, drag or scroll up and down to look through the whole song before you play it (scroll down or drag down looks ahead) |
| 0.1.3 | 2026-12-15-4 | pale blue `#d4eeff` | Settings: a Speed (tempo) slider, 50 to 140 beats a minute; the rain can be panned sideways (drag, or scroll sideways) to see other pitches; during a sing run the falling cascade follows what the mic hears (the piano too); Free play: press it, play the piano, press Stop, and what the mic heard becomes "My free play", which Listen replays and Sing lets you sing against (kept in memory until you reload) |
| 0.1.2 | 2026-12-15-3 | sky-blue `#dcf1ff` | Notes fall for 1 s instead of 2 s, so each note is drawn about 1.7 times longer; a song strip at the top shows the whole tune, scrollable, following the playhead during a run; during a sing run the mic registers every steady pitch it hears (the piano too), shown as a heard row under the song, also in replay |
| 0.1.1 | 2026-12-15-2 | sky `#e4f6ff` | Replay my run: her last sung run comes back with the rain, the hits, and her pitch as a soft tone; best hit count per tune kept on this device; load a file of notes (JSON) and the rain falls from it, kept on this device |
| 0.1.0 | 2026-12-15-1 | sky `#e4f6ff` | First build: falling notes (rain) with the hit line; four-beat count, then the rain; Listen plays the tones and the rain; Sing listens to the voice (own pitch engine, octave-safe) and judges each note Hit / Close / Miss; a Stop button; songs and tones in Settings; own songs file |
