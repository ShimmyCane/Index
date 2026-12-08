# Listen to Dad: convo v0.1

Jimmy's brief (as written):

> My kids do not listen to me and when I get mad, I yell and no one listens even further. I have an idea: something that uses their voices in pre-recorded tones in different layers of anger to tell themselves how to listen. Basic things like go poop or brush teeth, go shower, eat your food, and then "we are leaving in 10 or 15 minutes." It should work with their voices.
>
> The goal is to use the Voice repo for set-up, to have some default voices, then to record and overwrite those voices. A simple grid with emojis shows the different voice commands, and it scrolls down indefinitely until we finish the goal. There is an editing version and a command-usage version. Editing lets us record voices per person, using the family database, so everyone in the family can have their own voice recorded. There are different layers of "anger" (intensity) to capture the strength of my emotions.

Claude's plan (to confirm): Track A, family play. Start from Voice's Kokoro setup for default voices. Use mode is a scrolling emoji grid. Edit mode is behind ⚙️ and lets each person record clips per command and intensity layer, stored in the family database.

## Round 1: questions for Jimmy

Please answer inline under each question. Short answers are fine.

1. **Who records?** Do the kids record their own voices, or do you record them? Which kids and how old are they? (First names only, please. Keep the convo public-safe.)
2. **Who uses the grid?** Only you on your phone or iPad, or do the kids tap it too?
3. **The layers.** How many intensity layers do you want? My suggestion: 3 (calm, firm, serious). The word "angry" in a kids' app could make the kids react worse, so tell me if you want a different name or a gentler feel.
4. **Default voices.** Is a Kokoro synthesised voice fine as the starting default, or should the defaults be a neutral voice you pick? Note: Voice's current stories use Kokoro, which runs in the browser or as pre-made MP3s.
5. **Storage of clips.** Recorded clips are real family voices. The Voice repo rule is that family voice audio is never committed to a public repo. Options:
   - a) Supabase Storage in a private bucket, read by family login only (recommended)
   - b) stored only on the device (no database)
   - c) a private folder that is not committed
   Which one?
6. **Login.** Does the family database already have a login for each family member, or should kids use a shared family device with no login?
7. **The goal.** "Scrolls down indefinitely until we finish the goal": what ends the goal? A tap on "We're done", or a timer (e.g. 10 or 15 minutes), or both? Should the grid show a countdown?
8. **Emoji list.** Start with brush teeth 🪥, poop 💩, shower 🚿, eat your food 🍽️, shoes 👟, leaving now 🚗. Add, remove or change any?
9. **Fallback.** If a person has no recording for a command yet, should the grid use the default voice, or stay silent and show a warning in ⚙️?

## Notes from Claude (for later rounds)

- The Voice repo has a planned database: tables prefixed `voice_`, publishable key only, SQL by hand. This project would have its own `listen_` tables in the same family Supabase project, or share the `voice_` tables if you want one shared family store. Tell me which.
- The Voice repo's voice-clone skill (Chatterbox, on CPU) could make a clone from a recording. That is a later option, not the first build.

## Round 1: Jimmy's answers

(Recorded by Claude from Jimmy's reply, in his words where possible.)

1. **Who records?** No answer yet. Open, see v0.2.
2. **Who uses the grid?** No answer yet. Open, see v0.2.
3. **Layers.** "Sure you can have: firm and serious." Read as yes to three layers, with calm as the first. Confirm in v0.2.
4. **Login.** The same login as the database. A profile-switch icon in the upper right corner changes the voice profile.
5. **Storage and recording.** This is a sound booth, not a long recording. Tap to start recording, tap to stop. The booth closes itself after the stop. Where the clips are kept is not answered; see v0.2.
6. **Default voice.** A child's voice, a girl. Synthetic defaults are on the website. Kokoro has no child voice; see v0.2.
7. **The goal.** No answer yet. Open, see v0.2.
8. **Emoji list.** Start with stock sayings first, each with an emoji. A lab option lets Jimmy add new phrases and emojis, and tweak them later from the back.
9. **Fallback.** No answer yet. Open, see v0.2.
