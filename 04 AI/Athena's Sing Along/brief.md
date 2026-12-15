# Athena's Sing Along: brief

**State (2026-12-15, version 0.2.1):** Round 3 built on the 0.2.0 canvas. Songs in settings as note cards (two placeholders, Twinkle, Mary had a little lamb, Row, row, row your boat; traditional tunes, public domain). Drag a bar up or down when idle (kept per song, "Back to the set song"). "Keep the last song's pitch". "Find my range" (a low hold then a high hold) and songs fit to the range, centred, clamped inside it when they fit. Lead-in of 3.5 beats (2.1 s at 100 beats a minute) before the first note, in Listen, Record and Play both, so the time bar moves first. Notes for improvement and the version log are in the Family database (sg_notes live; sg_version_log applied 2026-12-15). Headless-tested only (Playwright at 390 px: no page errors, five cards, keep-pitch shift, range fit, drag kept after reload, Record with the fake microphone). Not tried on an iPad or with Athena.

**Earlier state (2026-12-14):** MVP 0.1.0 built after Jimmy's answers (convo v0.2). Headless-tested only (node tests for the detector and scoring; Playwright at 390, 768 and 1180 widths, including the whole microphone path with a fake device). Not tried on an iPad or a child's voice. Takes on the device; database planned (`sg_`), not applied.

**Idea:** listening-first vocal practice. One circle: silent count-in, guide tone, she sings, kind sentence, her take then her take with the line under it. Beginner target (E4 G4 A4 C5), transposable. Separate project (R2, R7). Track A.

**Architecture:** plain HTML/CSS/JS, no build, classic scripts with a build number on each link. `pitch.js` YIN (130 to 2200 Hz), `analysis.js` pure scoring and sentences, `audio.js`, `store.js`, `app.js`.

**Privacy:** the singer is a young child with a private teacher. Repo holds first name only; no age, school, teacher, location or recordings.

## Lessons to apply

F1 fixed spots for the main action; F3 plain words with real numbers (sentence uses "a quarter of a piano key"); F6 few options; F9 short labels; H1 Pages for the mic; H3 offline is not an error; H8 `athsing_` storage keys; H9 audio built at first touch; H10 mic with processing off; H11 one mic request per visit, no automatic retry; L17 no family details in content; P1/P2 gear and opt-in errors; P8 phone-width check; P15 48 px targets; T3 assert known pitch (done in node tests); T12 real touch events (Playwright tap); W2 verify on real device (not done yet); W3 what should never happen (built, see schematic).

**Verified:** detector within 10 cents from 196 to 1900 Hz; made-up takes with known errors (top note 50 cents low, 40 high, an octave lower, quiet voice, silence, vibrato) scored correctly; fake-microphone run goes countin, guide, sing, feedback and says the right sentence; no sideways scroll at three widths; targets at least 46 px.
**Unverified:** a real child's voice on a real iPad (detector clarity threshold, count-in length, auto-stop); the spoken answer on iPad Safari; echo of the guide tone into the microphone without headphones (the count-in is silent, the guide ends before listening starts, but speaker tail is untested); long sessions.

**Next:** Jimmy tries it with her and leaves notes in ⚙️; then convo v0.3. Likely next builds: objective editor, "hear it corrected", live tone with headphones, database sync.

**2026-12-14 (later):** `sg_notes` applied to the Family project (test rolled back first; verify read-only: RLS on, three family policies, anon blocked, registered as app `sing-along`). The page signs in with the family login (session on the device, password not stored) and saves notes to `sg_notes` when signed in; notes also stay on the device. Not yet tested with a real family sign-in (no login here). Six unregistered objects in the Family project belong to other apps (`ec_people`, `lkg_children`, `lkg_submissions`, `storytime_*`); not touched.

**Round 2 notes (2026-12-14, PR #356):** record at least 5 s, stop after 3 s quiet; 2 s pause before the analysis; her voice against the line on the main screen (dashed boxes). First version of the note nudge: ⚙️ "Fix a note" moves one held note of the last try by 25 cents, and it plays back (resampled, so the note's length changes a little; PSOLA or a phase vocoder is the next step). Tested in node (shift by +100 cents reads back as +100) and in headless Chromium with no errors. Not tried on an iPad.

**Singing along with Athena (2026-12-14, after notes round 2; earlier called Mom's way):** sing first, fix the notes, hear the fixed try, then save it as "Your fixed line" (⚙️ Fix a note → Use this as my line to match). The guide, the scoring and the picture then use that line; "Back to the set line" restores the original. Tested in headless Chromium: the fixed line is saved, survives a reload, and singing it scores right on.

**2026-12-15 (round 3, version 0.2.1):** Lead-in is a clock offset: song time 0 is the first note, and the take, trail and scoring all use song time (the lead is removed once, when the take is cut). The time bar's "none" value is null, not -1, because -1 sits inside the lead-in. Settings: the family notes and version log use the Family project (`js/family.js`, `sg_notes`, `sg_version_log`); the page keeps its own copy of the version log (`js/versions.js`) as the last fallback. The sandbox here cannot reach the Family database host, so the live read was not checked from this container (the page treats it as offline, with no error shown).
