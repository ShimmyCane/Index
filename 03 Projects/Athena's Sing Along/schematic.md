# Athena's Sing Along

Tagline: *Sing along with Athena*

Track: A. Family play (proposed; confirm in `convo/convo v0.1.md`, Q0)

Purpose: a listening-first vocal practice companion: the singer records one take, the app maps it against an ideal pitch line and replays the feedback as sound (guide tone, corrected take, spoken or sung cues) with almost no screen, and the same engine becomes a framework for future voice-practice tools.

Status: idea

## Lessons to apply

(from `04 AI/lessons_index`, chosen at start; each becomes a requirement or a smoke-test check in the first build)

- **F1** Keep frequent actions in fixed spots: one big record/play control that never moves.
- **F3** Explain in plain words, with the real numbers: feedback says "a little flat on the high note, by about a quarter of a step", never raw cents alone.
- **F6** Fewer, distinct options: one practice at a time, few settings.
- **F9** Short labels, emoji plus tag.
- **H1** GitHub Pages for anything needing a microphone (artifact previews cannot use it).
- **H3** Offline is not an error: takes live "on this device" and that is said calmly.
- **H8** Prefix storage keys `athsing_`.
- **H9** Web Audio built at page start; resume the engine inside the first touch (guide tones, cues, corrected playback).
- **H10** Switch off echo cancelling, noise suppression and auto gain on the mic; they distort singing pitch and loudness.
- **H11** One microphone request per visit; never retry after a refusal; a button to try again; iOS needs a touch first.
- **L17** Family details are a device setting, never content: nothing about the child in the repo.
- **P1 / P2** Gear lower right with Show errors last; errors opt-in at the bottom.
- **P8** Check every page at phone width in a headless run.
- **P15** Targets at least 48 px; touch-action: manipulation.
- **T3** Zero JS errors after each change; assert the numbers (pitch detector must return the known frequency of a synthesized tone).
- **T12** Test touch with real touch events.
- **W2** Verify on the real thing: a real voice on a real iPad has not been tested until it has.
- **W3** Ask "what should never happen in this tool?" (see convo Q8).

## Direction (from the first message, to confirm in convo v0.1)

- Feedback by **listening**, with the least possible UI.
- **Record one go**, map it to an idealized pitch line, and report **pitch accuracy** and **note length / timing**, so she can practise and re-record.
- She can **enter her own objectives** (a phrase, a high note, a song section).
- A **framework** so later tools (breath, volume/projection, rhythm, ear training, warm-ups) plug in to the same capture, analysis and feedback pieces.
- Related repos to look at: Athena's Piano Companion (graduated: hands-free recording, mic, pitch) and My Curiosities (profiles, capstones, tutor).

## Main pages

(to be filled after convo v0.1) Sketch: one screen, one large circle. Tap, hear the starting note, sing, hear the result. ⚙️ holds everything else.

## Database plan

None yet. Device storage first (IndexedDB for takes). Decide in convo v0.1, Q6.

## Feedback plan / Controls plan

Notes box in ⚙️ with the first build (`/feedback-notes`). Controls: not a game.

## Open questions

See `convo/convo v0.1.md`.
