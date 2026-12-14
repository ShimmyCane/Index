# 05 Framework and bigger picture

## Reusable pieces for "voice practice tools"

Each future tool (breath timer, volume steadiness, rhythm clap-back, interval ear training, warm-up leader) should reuse the same parts:

| Piece | Job | Seen already in |
|---|---|---|
| **Mic capture** | one permission, processing off, level meter off-screen | Piano Companion (record, worklet) |
| **Analysis** | pitch (f0), onset/offset, loudness | Piano Companion (rough pitch, onsets) |
| **Objective** | what she is trying to do, with tolerances | new here |
| **Reference player** | plays guide tone, ideal line, backing | Web Audio synthesis (lesson H9) |
| **Feedback voice** | turns numbers into chimes, words, corrected audio | new here |
| **Take store** | keeps takes on the device, best and first | Piano Companion (IndexedDB) |
| **Progress** | tiny, kind history; no scores against others | My Curiosities (capstones, memories) |

A tool is then: *objective + analysis recipe + feedback style*. That is the framework to design in the first build, even if only one tool exists.

## Relation to the other repos

- **Athena's Piano Companion** (graduated to its own repo, ShimmyCane): hands-free recording, mic setup and pitch reading are the nearest ancestor. Its lessons (H10, H11, trim and mixer being pure, node-testable modules) apply directly. Not yet read in detail for this note; read the graduated repo's code before building (`04 AI/Graduated/Athena's Piano Companion/` holds its brief and lessons).
- **My Curiosities** (nursery): a family learning framework with profiles, rooms, a tutor and capstones. Singing could be one **room**, and a recital or a recorded song could be a **capstone** (a tangible memory). The tutor idea (find the next step) fits "she enters her own objectives". Keep Sing Along standalone for now and share a data shape later.
- **Listen to Dad** (nursery): voice-recording and sound booth parts; clips stay out of the public repo, same rule here.
- **Rhythm Sticks** (graduated): timing and audio-clock lessons.

## "Listening-first" UI idea

One large circle. Tap: she hears the starting note. She sings. The app answers with sound (guide, then her take with the ideal under it, then, if she asks, the corrected take). Everything else (choose objective, speed, key, show a graph) sits in ⚙️. A graph can exist as an opt-in "show me" for the teacher or parent.
