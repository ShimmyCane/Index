# Listen to Dad

Track: A, Family play (proposed, to confirm in convo v0.1)

Purpose: A family soundboard where each person's own recorded voice gives short, layered-intensity instructions (brush teeth, go poop, shower, eat your food, "we leave in 10 minutes").

Status: idea

## Main pages (proposed)

- **Command grid (use mode):** a big-button grid with an emoji per command. Tapping one plays the recorded voice at the chosen intensity. The list scrolls down without end until the goal (leaving on time) is reached.
- **Recording / editing mode (behind ⚙️):** pick a person, pick a command, pick an intensity layer, record or overwrite the clip.

## Foundation

- Start from the `Voice` repo (`ShimmyCane/Voice`): its Kokoro setup gives default (synthesised) voices to start with.
- Recorded family voices replace the defaults, per person.

## Database plan

- Family Supabase project (see `04 AI/Supabase/`). Tables prefixed `listen_`, to be defined in `database.json` during planning.
- Clip audio is personal. It is not committed to the public repo. Storage choice is open (see convo).

## Feedback plan

- Planned later, once a first page runs (`/feedback-notes`).

## Controls plan

- Taps only. No game controls.

## Palette & defaults

- Track A family defaults: pastel palette, bold 3px borders, offset shadows, big touch targets, ⚙️ lower right, errors at the bottom behind "Show errors".

## Open questions

See `convo/convo v0.1.md`.
