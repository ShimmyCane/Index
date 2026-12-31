# Chinese Check: lessons

- `replaceChildren` and `append` print `null` as text: filter the list first. Found only by looking at a screenshot; the error-free test had passed.
- A "play sound" button labelled with the character gives away a writing question.
- A placement that starts above stage 1 must be able to step down, or a miss reads as "nothing known".
- Long recordings: ask MediaRecorder for a piece every few seconds and store each in IndexedDB. A reload mid-recording then loses seconds, not the lesson.
- A level bar must look at a window longer than the time between looks (`fftSize` 16384 for 250 ms), or it misses short sounds and shows silence.
- Hold the "unsaved" state before letting go of "recording", so the leave warning never lapses between them.
- Speech models: official GitHub release files worked where Hugging Face's storage host was refused. Check a project's own releases first.
- Speaker splitting on a synthetic lesson: giving the number of speakers fixed a voice split in two. It still gave the child's one English sentence to an adult; comparing each line's pitch with its speaker's caught it. Flag such lines, do not move them.
- Speech-to-text turned an English word inside a Chinese sentence into similar-sounding characters. Do not read "no English" from a machine transcript.
- Keep the analysis on a plain transcript a person can fix or type. It can be tested against hand counts with no models.

## 2026-12-31: moved to the stroke repo
- It should have started there: the repo already had stroke data, a Mandarin voice setting and a shared ⚙️. Look for the real home before making a nursery page.
- Pages of one GitHub account share a web address origin, so device storage carries over between repos.
