# Listen to Dad

Track: A, Family play (confirmed in convo v0.1 round 1)

Purpose: A family soundboard where each person's own recorded voice gives short, layered-intensity instructions (brush teeth, go poop, shower, eat your food, "we leave in 10 minutes").

Status: MVP 0.1.0 (2026-12-08; grid, layers, people, sound booth, lab, ⚙️ drawer; device storage only; Kokoro af_sky default voice not yet heard on a real device)

## Main pages (proposed)

- **Command grid (use mode):** big buttons, one per saying, each with an emoji. Tapping one plays the voice at the chosen layer. The list scrolls down without end: no goal, no end tap, no timer.
- **Voice profile icon (upper right):** switches the voice profile. Logged in, family voices load; otherwise the synthetic defaults (a child's voice, a girl) play.
- **Sound booth (edit mode, behind ⚙️):** tap to start recording, tap to stop. The booth closes after the stop. Each profile records its own voice; a guest profile can too. Missing clips play the default voice.
- **Lab (behind ⚙️):** add new phrases and emojis, record the layer in place, and tweak the stock sayings later.
- **Stock sayings (confirmed):** nine, each with an emoji (convo v0.2 round 3).

## Foundation

- Layers: calm, firm, serious (convo v0.2 Q1, assumed).
- Login: the same login as the family database.
- Start from the `Voice` repo (`ShimmyCane/Voice`): its Kokoro setup gives default (synthesised) voices to start with.
- Recorded family voices replace the defaults, per person.
- Kokoro has only adult voices. Default for now: `af_sky` (convo v0.2 Q2 answered).
- Clips: private family database bucket, read only with a family login (convo v0.2 Q3).
- Lab records in place: synced when logged in, saved on the phone otherwise.
- Cache: synthetic defaults and family voices are cached on the device.

## Database plan

- Family Supabase project (see `04 AI/Supabase/`). Tables prefixed `listen_`, to be defined in `database.json` during planning.
- Clip audio is personal. It is not committed to the public repo. Storage choice is open (see convo).

## Feedback plan

- Planned later, once a first page runs (`/feedback-notes`).

## Controls plan

- Taps only: tap the grid, tap to start and stop recording in the booth.

## Palette & defaults

- Track A family defaults: pastel palette, bold 3px borders, offset shadows, big touch targets, ⚙️ lower right, errors at the bottom behind "Show errors".

## Open questions

See `convo/convo v0.2.md`.

## Build log

- MVP 0.1.0: `index.html`, `css/style.css`, `js/app.js`, `js/live.js` + `js/live_worker.js` (copied from Voice), `lib/kokoro.web.js` (copied, Apache 2.0).
- Checked headless at 390, 768 and 1180 px: zero JS errors, no horizontal scroll, grid grows, drawer and people sheet open, layers switch, booth records and saves a clip for the chosen person (fake microphone), made default clip is cached, errors show at the bottom only when opted in.
- NOT checked: the real Kokoro voice (model download from Hugging Face not tried in the container), a real iPad microphone, and how the endless grid feels on a real device.
- 0.2.0: family database. Migration `listen_to_dad_family` applied to the Family project (tables `listen_members`, `listen_sayings`, `listen_clips`, private bucket `listen-clips`; registered; verify and advisors checked). `js/family.js` signs in with the family login (plain fetch), `js/app.js` uses family members as people when signed in, the booth sends each recording to the database, Sync pushes sayings and this member's recordings and downloads everyone's. Notes go to the shared `gen_notes` table. Version log in ⚙️.
- Tested headless with a mocked database at 390, 768 and 1180 px: sign-in names the family members, booth recording uploads to the member's folder, sync downloads another member's clip, the database check reports four tables reachable, a note is sent, sign-out returns to this device. Zero JS errors.
- NOT checked: a real family sign-in (no credentials in the container), a real upload from an iPad, and RLS as a signed-in user (the policies were checked in SQL, not by a live signed-in session).
- Linking a sign-in: create the user in the dashboard, then insert one `listen_members` row by hand (see `database.json`).
- Not in 0.2.0: the countdown (open), the goal (scroll never ends by design).
- 0.2.1: people come from the family database (`family_members`), cached on this device so they show when signed out; Guest is always there. The app no longer adds or edits people.
- 0.2.2: people load on sign-in even when the sign-in is not linked to a family member yet (the family list is readable by any signed-in person). A "Load people from the database" button under People forces a reload and says how many came back. Found on a live sign-in: `listen_members` had no rows, so the sign-in showed only Guest.
