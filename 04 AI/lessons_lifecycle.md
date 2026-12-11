# Lessons lifecycle

How a lesson moves from a nursery seed to the next project. Four stages, with a gate between each pair. Recorded 2026-12-11 from Jimmy's diagram.

## The four stages

1. **Nursery (active build).** Rapid prototyping and first structural decisions. Capture early scars, friction points and rejected trade-offs in the project's `04 AI/<Project>/lessons.md`. Before a big step, pull the relevant slice from the lessons pool.
2. **Graduated repos (mature phase).** Live use, maintenance, edge cases, and scale and cost realities. Append post-graduation lessons to the repo's own notes. A graduated repo is also a reference for structurally similar new projects.
3. **Master lessons volume (searchable compendium).** One bound reference, with tags for domain, stack, pattern, failure mode and phase (nursery or mature). Each rule carries its evidence and a link back to the source repo.
4. **New or next project (upfront design).** Query the volume for matching tags and constraints first. Optionally read one or two graduated repos for mature patterns. Start with stronger structural decisions and fewer repeated mistakes.

## The gates

- **Nursery → graduated repo:** the project is stable, shipped or handed off. Run `/graduate-project`; see `04 AI/graduations.md`.
- **Graduated repos → volume:** a periodic harvest. Promote a rule only when it has held in more than one project, and keep its source link.
- **Volume → new project:** a pre-design and refactor review. Check the tags before the first decision.

## Where each stage lives today

| Stage | Status | Where |
|---|---|---|
| 1. Nursery | Working | `04 AI/<Project>/lessons.md`, `03 Projects/<Project>/` |
| 2. Graduated | Working, manual | `04 AI/graduations.md`; the project's own repo |
| 3. Volume | **Partly built.** `02 Refs/lessons_volume.html` is the readable book (generated from `04 AI/lessons_library/`), with chapters, status and an index, linked from the home page ⚙️ panel. Its source is still the untagged `04 AI/lessons_pool.md` | `02 Refs/lessons_volume.html`, `04 AI/lessons_pool.md`, `04 AI/patterns.md` |
| 4. New project | Working | `/start-project` reads the pool, then the brief |

## What would make stage 3 real

Not decided yet. Options, for Jimmy to choose:

- Add a tag line to each lesson in `lessons_pool.md` (domain, stack, pattern, failure mode, phase). This is the smallest step and needs no new tool.
- Move the pool to a searchable file (JSON or SQLite with full-text search). Worth it only once the pool is much longer than it is now.

Until a choice is made, the pool stays as Markdown and nothing changes.
