# Listen to Dad

Track: A, Family play (confirmed in convo v0.1 round 1)

Purpose: A family soundboard where each person's own recorded voice gives short, layered-intensity instructions (brush teeth, go poop, shower, eat your food, "we leave in 10 minutes").

Status: idea

## Main pages (proposed)

- **Command grid (use mode):** big buttons, one per saying, each with an emoji. Tapping one plays the voice at the chosen layer. The list scrolls down without end until the goal is reached (still open: convo v0.2 Q6).
- **Voice profile icon (upper right):** switches the voice profile. Logged in, family voices load; otherwise the synthetic defaults (a child's voice, a girl) play.
- **Sound booth (edit mode, behind ⚙️):** tap to start recording, tap to stop. The booth closes after the stop. Pick a person, a saying and a layer (calm, firm, serious).
- **Lab (behind ⚙️):** add new phrases and emojis, and tweak the stock sayings later.
- **Stock sayings:** a starting set, each with an emoji (list in convo v0.2 Q8).

## Foundation

- Layers: calm, firm, serious (convo v0.2 Q1, assumed).
- Login: the same login as the family database.
- Start from the `Voice` repo (`ShimmyCane/Voice`): its Kokoro setup gives default (synthesised) voices to start with.
- Recorded family voices replace the defaults, per person.
- Kokoro has only adult voices. The default girl's voice is an open question (convo v0.2 Q2).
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
