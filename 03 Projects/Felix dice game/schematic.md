# Felix dice game

Track: A. Family play (kids' game). Felix co-designs it; the first build follows his answers.

Purpose: A daytime routine board where a child rolls a dice, follows the path to a routine activity, does it, and sees it logged by date.

Status: MVP 0.1 (2026-12-12, `index.html`). Device-tested headless only, not yet on a tablet. Layout and the number-to-activity pairs are provisional (convo v0.3).

Decided in convo v0.1 and v0.2 (answers 2026-12-12):
- Anyone can play. The game labels follow Felix's drawing (Chinese); the instructions are in English.
- A number means: follow the arrow from that square to that activity. The dice is moved to its box.
- Real dice: the child taps the box with the rolled number. Off the paper (0) is brushing teeth; the child taps the 0 square.
- Sleep is the last box for now. The game keeps going afterwards. Sleep could be a little child with ZZZ (idea for later).
- Undo: not needed. Note after an activity: skipped for now. Improvement: decided during play.
- The log is built on the device now. Later, anyone logged in who opens ⚙️ sees the log.

## Source

- Felix's hand-drawn layout (photo, 2026-12-12): a winding path of numbered squares (1 to 6 and on), with boxes for the routines: homework (做作业, do your homework), brush teeth and wash face (刷牙洗脸), write Chinese (写中文), read books, piano (弹钢琴), play (玩), sleep (睡觉). Some boxes are blank. Arrows show the direction of travel. A real six-sided dice sits at the top right of the drawing.

## Main pages

1. **Board (the one page).** Full-screen vector artwork of Felix's layout as the background. The dice and the piece sit on the board. Routine boxes are large and labelled with a Chinese word, an English word and a small picture.
   - **Artificial dice:** a top-down view of the board. Tap the dice to roll. The rolled number holds on screen for about one second, then the piece moves along the path to the matching box. The arrow from the box to the activity is traced, and the activity card opens.
   - **Real dice:** the child rolls a real dice, then taps the box with the rolled number. The same activity card follows.
2. **Activity card.** Shows the activity. The child marks it done. Then a short optional note box opens (free text, optional).
3. **⚙️ drawer (lower right, the one gear).** Dice mode (artificial or real), sound on or off, the log by date, the improvement notes, the database check, Show errors (last, opt-in).
4. **Log by date (inside ⚙️).** A list of days, each with the activities done and the notes. Read only for now.

## Rules from Felix

- **Off-board roll = brushing teeth (刷牙洗脸).** A dice that rolls off the paper (outside the game board) is the only way to reach brushing teeth. Felix, 2026-12-12, `convo/convo v0.2.md`. Open: where the piece goes from there (convo v0.2, questions 1 to 4).

## Lessons to apply

From `04 AI/Felix dice game/brief.md` (chosen from the lessons index, track Family play + database):

- F1 Keep frequent actions in fixed spots: the dice and the gear stay in the same corners on every screen.
- F2 Undo is a core mechanic: an Undo for the last move (requested in convo, to confirm).
- F3 Explain in plain words, with the real numbers: a collapsed "How to read this" note in ⚙️.
- F5 Animate to explain change, then leave the result up: the piece move and arrow trace, then the card stays.
- F9 Short labels; pair an emoji with a short tag on each box.
- F12 Light pastels, bold 2.5 to 3.5 px borders, tactile depth.
- P1 One gear everywhere, lower right.
- P2 Errors are opt-in, at the bottom, behind ⚙️.
- P3 Hidden is not removed: the log and the notes stay reachable in ⚙️.
- P9 Use viewBox only for the vector artwork; size it with CSS on a wrapper.
- P11 CSS transform for the piece movement.
- P14 Pointer events, with a small threshold, so a tap is not a drag on the real-dice boxes.
- P15 Targets at least 48 px (68 px for children); touch-action: manipulation on the board.
- H1 GitHub Pages hosts the page (it needs a device and a database).
- H3 Offline is not an error: say "this device only" when the database is not reachable.
- H8 Prefix storage keys with `fdg_`.
- S3 Enable RLS in the same step as each table.
- S4 Revoke default anon grants explicitly.
- S5 Never a sign-in email in a public migration; owner by auth user id.
- S8 Only the publishable key goes in browser code.
- S13 The activity log is a table, not files.
- W1 Clarify before building (convo v0.1).
- W7 Track set first: family play.
- W20 Feedback as numbered wishes and bugs, one convo file per round.
- W21 Versioned convo files, never compacted.
- T3 Playwright: zero JS errors after each change; assert the numbers (for example: 6 squares on the path, one dice roll per turn).
- T5 Browser tests find what unit tests miss: test the move animation and the real-dice tap in a browser.
- G7 "Full game" means the whole first version. The first build is everything Felix asks for in convo, not a slice.

## Database plan

- Database: Family Supabase project (`twvqvutrcobedvuhnzxq`), prefix `fdg_`.
- Tables (planned, see `database.json`): `fdg_activity_log` (one row per activity done, with a date), `fdg_improvement_notes` (an improvement note per date or activity).
- **Not applied yet.** Family data is written only after family sign-in is built (`database workflow.md`, rules). Until then the page stores the log on the device only (localStorage with the `fdg_` prefix) and shows "this device only" in ⚙️.

## Feedback plan

- Feedback notes box in ⚙️ (`/feedback-notes`) in the first build, so Felix and Jimmy can tag a note to the board, a box, or the activity card.

## Controls plan

- Artificial dice: tap to roll (no drag needed). Real dice: tap a box. The lower right holds the gear; no joystick.

## Palette & defaults

- Track A: pastel palette (soft vanilla background, sage, peach, mint, coral for the boxes), bold dark outlines, offset shadows. Felix's drawing is the layout, not the palette; to be confirmed in convo.

## Open questions

See `convo/convo v0.1.md`, questions 1 to 10.

## Monopoly-style game (0.3.0, placeholder)

- `monopoly/index.html`: the second game, reached from the routine game's settings (游戏) and back from its own settings. Board of 24 spaces with placeholder properties, bank, cash, mortgage, houses, chance and chest. Dice as in the routine game.
- `monopoly/js/engine.js`: rules, no DOM. `monopoly/tests/engine.test.js`: 22 tests (`node tests/engine.test.js`).
- `monopoly/data/board.js`, `monopoly/data/cards.js`: placeholder names and amounts (classic scripts, work from file://).
- `monopoly/CONTRACT.md`: data format and engine API shared by the build agents.
