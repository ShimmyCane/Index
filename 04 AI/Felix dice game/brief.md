# Felix dice game: brief

Status: idea (planning, convo v0.1 is open)

## What it is

A daytime routine board game for Felix. He rolls a dice (artificial or real), follows the path to a routine box, does the activity, and the day is logged by date. The idea was drawn by Felix. Build it with him, one round at a time.

## Decisions so far

- Track A: family play (kids' game), per `02 Refs/Workflow/family_project_track.md`.
- One page: the board is the background vector artwork. Gear in the lower right holds the options and the log.
- Two dice modes: artificial (tap to roll, top-down board, piece moves, arrow traced) and real (tap the box with the rolled number).
- Database: Family project, prefix `fdg_`, two tables planned (`fdg_activity_log`, `fdg_improvement_notes`). Not applied until family sign-in exists. Device-only storage until then.
- The first build is everything Felix asks for in convo (G7), but the convo comes first.

- Felix (2026-12-12): rolling the dice off the paper, outside the board, is the only way to get brushing teeth. Recorded in `convo/convo v0.2.md` and `schematic.md`.

## Open

- Convo v0.2 questions 1 to 4: where the piece goes after an off-board roll, what happens after brushing teeth, how a real dice counts "rolled off", and whether there is more than one 0.

- Convo v0.1 questions 1 to 13 (answers pending from Felix and Jimmy).
- Whether the path numbers are moves or fixed squares.
- Sleep at the end, and the blank boxes.

## Lessons to apply

Listed in full in `03 Projects/Felix dice game/schematic.md`, under "Lessons to apply":
F1, F2, F3, F5, F9, F12, P1, P2, P3, P9, P11, P14, P15, H1, H3, H8, S3, S4, S5, S8, S13, W1, W7, W20, W21, T3, T5, G7.

## Answer page

- Convo v0.1 answer page (private to the owner; Jimmy shares it from claude.ai if Felix should answer): https://claude.ai/artifact/4P39sqoRJF5GRPxVfp3mRz
- Built with `/convo-applet`. Store checked on 2026-12-12: reachable, no answers yet.
- When answers come back: copy them into `convo/convo v0.1.md` under a new "Answers" section, then update this brief.

## Next

1. Jimmy and Felix answer convo v0.1.
2. Write convo v0.2 if more questions come up (never rewrite v0.1).
3. Build the MVP: the board with the artificial dice, then the real-dice mode, then the log.
4. Apply the database migration only after family sign-in is built.
