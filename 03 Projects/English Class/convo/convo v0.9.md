# English Class: convo v0.9

Jimmy: "Yes" to building the photo storage and the milestone snapshots (convo v0.8).

## Built (database, applied to the Family project)
- **Private photo bucket `ec-work`.** Images only (jpeg, png, webp), up to 8 MB each. Any linked family login can read and write. One folder per family member.
- **`ec_work`.** An index of each photo: the family member, the related submission (optional), the kind (printed worksheet, handwritten, or screen capture), a caption, and the time.
- **`ec_milestones`.** A snapshot per milestone: the scores, the objectives and their status, a summary, and the ids of the submissions and photos it covers. Kept so that older history can be compacted without losing the milestone record.
- Tested in a rolled-back transaction first, then applied. Verified: both tables have row-level security on, two policies, the bucket is private, two registry rows, and anon is blocked.

## Not built yet
- The applet does not upload photos or save milestones yet. The next step is the screen for it: pick a worksheet, take or choose a photo, and save it with the submission.
- The quick intake (age first, then question-bank items) is still to be designed. Jimmy asked for it earlier; it's the next item if you want it.
