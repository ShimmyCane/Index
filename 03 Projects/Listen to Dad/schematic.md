# Listen to Dad

Track: A, Family play (confirmed in convo v0.1 round 1)

Purpose: A family soundboard where each person's own recorded voice gives short, layered-intensity instructions (brush teeth, go poop, shower, eat your food, "we leave in 10 minutes").

Status: idea

## Main pages (proposed)

- **Command grid (use mode):** big buttons, one per saying, each with an emoji. Tapping one plays the voice at the chosen layer. The list scrolls down without end until the goal is reached (still open: convo v0.2 Q6).
- **Voice profile icon (upper right):** switches the voice profile. Logged in, family voices load; otherwise the synthetic defaults (a child's voice, a girl) play.
- **Sound booth (edit mode, behind ⚙️):** tap to start recording, tap to stop. The booth closes after the stop. Each profile records its own voice; a guest profile can too. Missing clips play the default voice.
- **Lab (behind ⚙️):** add new phrases and emojis, record the layer in place, and tweak the stock sayings later.
- **Stock sayings:** a starting set, each with an emoji (list in convo v0.2 Q8).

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
