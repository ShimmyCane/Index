# Listen to Dad: convo v0.2

Round 2. Round 1 answers are in `convo v0.1.md`, with Jimmy's reply under each question.

## What is now decided

- **Track A**, family play.
- **Layers:** three, calm, firm and serious, as the intensity of each phrase. Jimmy's reply says "firm and serious"; calm is assumed as the first layer. Check in Q1 below.
- **Login:** the same login as the family database. No separate sign-in for the kids.
- **Profile switch:** an icon in the upper right corner changes the voice profile.
- **Defaults:** synthetic voices are on the website for anyone. Logged in, the family voices load. Both are cached on the device, so the page does not reload them every time.
- **Recording:** a booth. Tap to start recording, tap to stop. The booth closes after the stop.
- **Default voice:** a child's voice, a girl.
- **Phrases first:** start with a set of stock sayings, each with an emoji. A lab option lets Jimmy add new phrases and emojis, and tweak the stock ones later from the back (⚙️).

## Round 2: questions for Jimmy

Please answer inline. Options are suggestions; "other" is fine.

**Q1. Three layers.** Is the set calm, firm, serious? Or do you want a different first layer (for example "gentle")?

**Q2. The child's voice.** Kokoro, the Voice repo's voice model, has only adult voices (its female voices are `af_*`, e.g. `af_sky`, `af_heart`). Options:
- a) Use an adult female Kokoro voice, raised in pitch to sound younger (quick, synthetic). *Recommended first step.*
- b) Use a girl's voice recorded from a real child, stored privately. This is a later step, with the child's own consent in the family.
- c) Accept an adult female voice as the default, unchanged.

**Q3. Where clips are kept.** Recorded family voices must not go into the public repo. Options:
- a) Family database, a private storage bucket, read only with a family login. *Recommended.*
- b) On the device only (no sync between devices).
- c) Both: device cache plus the database.

**Q4. Who records?** Dad records the family, or each child records their own? (First names only.)

**Q5. Who uses the grid?** Dad only, or the kids tap the grid too?

**Q6. The goal.** What ends the scroll: a "we're done" tap, a timer (for example 10 or 15 minutes), or both? Should a countdown show on the grid?

**Q7. Missing clip.** If a person has not recorded a phrase, should the grid play the default voice, or stay silent with a note in ⚙️?

**Q8. Stock sayings.** Here is a starting set. Keep, change or add:
- 🪥 Brush your teeth
- 💩 Go to the toilet
- 🚿 Go and have a shower
- 🍽️ Eat your food
- 👟 Shoes on
- 🎒 Get your bag
- 🚗 We are leaving in 10 minutes
- ⏰ We are leaving in 5 minutes
- 🛑 Stop and listen

**Q9. Lab.** Should the lab also let you pick the layer and record it right there, or only add text and emoji?

## Notes from Claude

- The Voice repo's database plan uses tables prefixed `voice_`. This project would use `listen_` tables in the same family Supabase project, unless you want one shared store. Listed in `database.json` at the planning step.
- The Voice repo's voice-clone tool (Chatterbox, on CPU) could make a clone from a recording. It is a later option.

## Round 2: Jimmy's answers

(Recorded by Claude from Jimmy's reply, in his words where possible.)

1. **Layers.** Yes: calm, firm, serious. Confirmed.
2. **Child's voice.** For now, use the female Kokoro voice `af_sky` as the default. Pitch-shift to sound younger is not decided; revisit later.
3. **Where clips are kept.** Yes to (a): the family database, in a private storage bucket, read only with a family login.
4. **Who records.** Each profile records their own voice. A guest profile can also record its own. With no login, the app falls back to the automatic (default) recording.
5. **Who uses the grid.** Anyone can use the grid, after choosing their profile or the target profile.
6. **Recording.** A tap to start recording and a tap to stop. This answers how the booth works, not how the scroll ends. The goal (what ends the scroll, and whether a countdown shows) is still open: see Q6 in round 2.
7. **Missing clip.** Play the default voice.
9. **Lab.** Yes. The lab lets you pick the layer and record the voice right there. When logged in, it syncs to the database. When not logged in, it saves on the phone only.

Still open: Q6 (what ends the scroll, and countdown), Q8 (the stock sayings list).

## Round 3: Jimmy's answers

6. **The goal.** No "we're done" tap. The grid goes on forever: no end, no timer that closes it.
8. **Stock sayings.** Confirmed: the nine sayings as listed (brush your teeth, toilet, shower, eat your food, shoes on, bag, leaving in 10 minutes, leaving in 5 minutes, stop and listen), each with its emoji.

Still open: whether a countdown should show on the grid. The "leaving in 10 / 5 minutes" sayings cover the timing, so this may not be needed.
