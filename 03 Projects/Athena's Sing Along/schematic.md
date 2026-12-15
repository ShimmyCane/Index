# Athena's Sing Along

Tagline: *Sing along with Athena*

Track: A. Family play (confirmed, convo v0.2 answers)

Purpose: a listening-first vocal practice companion: the singer records one take, the app maps it against an ideal pitch line and replays the feedback as sound (guide tone, corrected take, spoken or sung cues) with almost no screen, and the same engine becomes a framework for future voice-practice tools.

Status: MVP 0.1.0 (2026-12-14; `index.html`; headless-tested only, not tried on an iPad or with Athena)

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

## Decisions (convo v0.2 answers, 2026-12-14)

Separate project from Piano Companion and, for now, from My Curiosities (notes may pass between them later). Takes on the device now; family database later. Silent count-in, guide tone, then listen. One hard-coded objective in the first build. Transposable with "a bit lower". First and best take kept. Teacher summary in the first build. Opt-in "show me" graph. Loudness never scored. Beginner target: she is at the first steps toward high notes, so the objective is a small climb (E4 G4 A4 C5), not an operatic note.

## Main pages

One page, `index.html`, one large circle:
1. Tap (wakes sound and microphone once).
2. Silent count-in: three dots fill. The microphone learns the room's quiet.
3. The guide plays the line.
4. "Your turn": she sings. It ends when she stops for a moment, when she taps the circle, or after a time limit.
5. The answer: a kind sentence (spoken if on, and on screen), then her own take, then her take with the line softly under it.
6. Tap again.

⚙️ (lower right, collapsible panels): Practice (a bit lower / higher), Hear again (target, last, first, best), Show me (pitch graph), This week (copyable summary), Options (spoken answer, volume), Notes for improvement, This device (Show errors, erase).

## How it listens (js/)

- `pitch.js`: YIN pitch detector, 130 to 2200 Hz (the Piano Companion reader stopped near 1000 Hz). Tested to within 10 cents from 196 Hz to 1900 Hz.
- `analysis.js`: pitch track, alignment (one shift from her first note), per-note pitch error in cents (median of the middle of each note, octave-folded), how long she held it, and the sentences. All pure, node-tested.
- `audio.js`: microphone with echo cancelling, noise suppression and auto gain off; guide tone and playback made in the page.
- `store.js`: settings, tries log, notes in localStorage (`athsing_`); first and best take audio in IndexedDB.
- `app.js`: the circle and ⚙️.

## Database plan

Notes: `sg_notes` is live in the Family project (2026-12-14), with a family sign-in in ⚙️ → Notes for improvement; notes stay on the device too. Takes and tries: planned, not applied: `database.json` (prefix `sg_`, Family project), for takes' summaries (numbers, not audio) and, later, the audio in a private bucket, so Jimmy can listen. Applied after the MVP is tried, with the family sign-in. Row-level security in the same step as each table.

## Round 3 (version 0.2.1, 2026-12-15)

- Lead-in of 4 beats (one 4/4 bar) before the first note (the time bar moves first); Listen, Record and Play both.
- Settings: five song cards with note pictures; drag a bar up or down when idle (per song, reset in Settings); keep the last song's pitch; find the singer's range (low hold, high hold) and fit the songs to it.
- Family database: notes (`sg_notes`) and version log (`sg_version_log`, read by anyone, written by the family sign-in). Built-in copy as the fallback.
- Files: `js/songs.js` (songs, lead-in, shift, range), `js/family.js` (sign-in, notes, version log), `js/versions.js` (built-in log), `supabase/002_sg_version_log.sql`.

## Feedback plan

"Notes for improvement" in ⚙️ (device first; copy all). Jimmy tries it with her on the iPad and leaves notes (R9).

## Controls plan

Not a game. One big circle; targets at least 48 px; touch-action: manipulation.

## Palette & defaults

Track A: pastel, bold 3.5 px borders and offset shadows (the Family Habits look, with fallback fonts; no font files yet), ⚙️ lower right.

## Not built yet (next rounds)

Objective editor (tap notes, set lengths; Q2); "hear it corrected" (pitch shifting); live tone while singing (headphones); family database sync; her own loudness-steadiness hint; real-iPad test of pitch reading on a child's voice and of the spoken answer.

## Open questions

See `convo/convo v0.3.md` (to be written after Jimmy tries it).
