# Felix dice game: brief

Status: MVP 0.1 (2026-12-12). `03 Projects/Felix dice game/index.html`. Layout and number-to-activity pairs are provisional; convo v0.3 is open.

## What it is

A daytime routine board game for Felix. He rolls a dice (artificial or real), follows the arrow from the number's square to a routine box, does the activity, and the day is logged by date. The idea was drawn by Felix. Build it with him, one round at a time.

## Decisions so far

- Track A: family play (kids' game), per `02 Refs/Workflow/family_project_track.md`.
- One page. The board is drawn from Felix's layout. The gear (lower right) holds the dice mode, the log, the database note and Show errors.
- Board: the exaggerated artwork (`art/felix_wide_opt3_exaggerated.svg`) is the board. Tap areas and the dice's rest spot are placed on it (`index.html`, artwork space 2016 x 1512). The 3D dice rolls on the board: it rests on the paper, then moves to the square and the arrow is traced to the box.
- Two dice modes: artificial (tap Roll; the number holds for a second; the piece goes to the square, the arrow is traced, the piece goes to the box) and real (tap the square with the rolled number).
- Off the paper (a 0) is brushing teeth. The only way to reach it. (Felix, convo v0.2.)
- Anyone can play. Labels follow Felix's drawing (Chinese); instructions are in English. (Convo v0.1.)
- Undo: not needed. Note box after an activity: skipped for now. Improvement: decided during play. Sleep is the last box; the game keeps going after it.
- The log is saved on this device now. Family sign-in comes later; then anyone logged in who opens ⚙️ sees it.
- Database: Family project, prefix `fdg_`, two tables planned in `database.json`. Not applied until family sign-in exists.
- The first build is everything Felix asks for in convo (G7), but the convo comes first.

## Answer pages

- Convo v0.1 answer page (private to its owner; Jimmy shares it from claude.ai if Felix should answer): https://claude.ai/artifact/4P39sqoRJF5GRPxVfp3mRz. Its answers are now recorded inline in convo v0.1, so this page is no longer needed for that round.
- Built with `/convo-applet`.

## Open

- Convo v0.3: confirm the number-to-activity pairs, the two blank boxes, how far to trace the artwork, and how often the 0 comes up in artificial mode.
- Convo v0.2 follow-ups: Jimmy to confirm that the zero square is the one next to the brushing teeth box.
- Not checked yet: the page on a real iPad, and the animation on a phone in portrait.

## Lessons to apply

Listed in full in `03 Projects/Felix dice game/schematic.md`, under "Lessons to apply":
F1, F2, F3, F5, F9, F12, P1, P2, P3, P9, P11, P14, P15, H1, H3, H8, S3, S4, S5, S8, S13, W1, W7, W20, W21, T3, T5, G7.

## Next

1. Felix and Jimmy answer convo v0.3 (mapping and the artwork level).
2. Trace the artwork closer to his drawing, if asked.
3. Family sign-in, then apply the `fdg_` database migration.

## 2026-12-23: Monopoly dice and house sheet (0.4.1)

- Both dice roll on the flat board and the piece moves by their sum. The bot shows each roll with its two faces.
- `monopoly/review/houses_and_hotels.png` renders all eight house and hotel models and the 1 to 4 house progression headless. Not yet reviewed by Jimmy.
