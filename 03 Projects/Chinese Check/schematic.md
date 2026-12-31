# Chinese Check

Track: A (family play), with a grown-up beside the child.

Purpose: a short first guess at where a child is in spoken and written Chinese, so they can start the curriculum (`03 Projects/My Curiosities/planning/chinese_curriculum.md`) in the right place.

Status: MVP 0.3.0 (2026-12-31). Not yet tried by a child or checked on an iPad.

## How it works
| Part | Child does | Who marks |
|---|---|---|
| 👂 Listen | hears a word or sentence, taps a picture or animation | the page |
| 🗣️ Speak | answers a spoken question about a picture; may record and play back | a grown-up (会, 差一点, 还不会) |
| 👀 Read | reads characters, taps a picture | the page |
| ✏️ Write | traces (stages 1 and 2) or writes (3 to 5) in stroke order | the page: 2 mistakes or fewer passes, 5 or fewer is half |

Five stages per part, three items each, 2 of 3 passes. It starts at the chosen stage, climbs while passing, and steps down if the first stage tried is missed. Each part gets its own stage.

## Talk (0.2)
Five open tasks (chat, say it again, picture story, retell, you teach) recorded as raw audio. The grown-up saves each take as a file. What to listen for: `03 Projects/My Curiosities/planning/chinese_speaking.md`.

`tools/listen.py` reads saved recordings on a computer and reports length, share of time speaking, pauses and pitch range, with a pitch drawing. It does not turn speech into words and does not judge tones.

## Lesson (0.3)
📼 records a whole lesson, 30 minutes or more, as one file on the device. Nothing is sent.
- Running time, recording state, sound level, size so far; warns if nothing is heard for 30 seconds or the microphone is taken.
- Echo cancelling, noise suppression and auto gain are requested off (H10). The screen is kept on where the browser allows.
- A piece goes to a backup in the browser every five seconds. After a crash or a closed tab, 📼 offers what was recorded. The backup is cleared only when the grown-up says the file is saved, or throws it away.
- Leaving while recording or unsaved asks first. Sound is compressed (about 128 kbit/s where the browser agrees, roughly 1 MB a minute).

`tools/lesson.py` turns the file into a transcript with speakers and a report about the child, the adults and the topic. Every line is marked measured, counted or guess. A person confirms who the child is. The analysis runs without models on a typed transcript. Setup and limits: `tools/README.md`. What to do with a report: `03 Projects/My Curiosities/planning/lesson_loop.md`.

## Files
`index.html`, `items.js` (all questions), `app.js`, `lesson.js` (the lesson recorder), `tools/`, `style.css`, `vendor/` (Hanzi Writer and stroke data).

## Limits
- The lesson recorder has not run on a real iPad or for a full 30 minutes on any device. The report has not been tried on a real child's voice.
- The items were written by an AI and not validated. A Chinese teacher should review them.
- The page does not judge pronunciation or tones; the grown-up does.
- Simplified characters only.
- Sound uses the device's Mandarin voice; a grown-up can read instead. Animations are moving emoji, not video.

## Lessons to apply
- F7, do not spoil the answer: no pinyin or English on question screens; the writing button does not show the character.
- F2, undo: ↩︎ on every question.
- L1, content apart from the engine: `items.js`.
- L17, family details are never content: results on the device only.
- P2, errors opt-in at the bottom behind ⚙️.
- H10, microphone clean-up off for the lesson.
- H9, sounds made with Web Audio.
- T3, a browser test with zero errors at three widths.
