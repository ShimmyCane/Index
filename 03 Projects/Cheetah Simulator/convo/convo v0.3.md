# Cheetah Simulator — convo v0.3 (2026-11-29)

Built in 0.5.0: skip time, better pounce, hide and nibble, skills that carry into later stages, and the AI helper. See `schematic.md` and `todo.md`.

## What changed (for Jimmy to check when you play)

- **⏩ Pass two days** (in ⚙️). The sun goes around twice in about 5 seconds, with a caption "Two days pass… •••". The stage clock moves on by two days (two-thirds of the stage). No flashing, no fast clock. Reduced-motion phones jump straight to the result.
- **Pounce** is now a tap: the cub winds up low, leaps in an arc toward where you push, and lands with a puff. A landing next to a butterfly catches it (one skill point). A miss says "Missed!" and costs nothing.
- **Hide** (hold): the cub crouches low, squints and the grass covers it. **Nibble** (tap, or stand still by a shoot): the head goes down and the shoot shakes.
- **Skills carry on.** Stage 1 buttons (Hide, Listen, Nibble) stay on the right in stage 2, and the skills list shows all skills up to the current stage.
- **AI helper** (⚙️, was "under development"). When on, it gives a hint after 25 seconds without a new skill, and an "Ask the helper" box answers from the game's own checked lines. It runs on this device and sends nothing anywhere.

## Questions (answer inline)

**1. AI helper.** Is this what you meant by "AI helper"? An AI chat would need a server or a key, which our zero-server rule does not allow for a family game. Do you want a real AI later (that is a decision about a server), or is the on-device helper enough for now?
> 

**2. Skip amount.** Is two days in five seconds the right skip? If you want it smaller or bigger, say how much.
> 

**3. Skip as a skill.** You said later the skip could be a skill. Should "Pass time" be learned (a skill that unlocks the button), or stay open from the start?
> 

**4. Pounce as a tap.** You wrote "hold, dash" before. The new pounce is a tap for a leap. Is that the pounce you want, or keep a hold-to-dash too?
> 

**5. Starting V2 to V4.** Your rule (convo v0.2, A2) is that each game starts with its own `/start-project` round before code. Do you want me to start V2 Gibbon Swing with its own questions first (then V3 and V4 in turn), or build the first two stages of all three now without the questions?
> 
