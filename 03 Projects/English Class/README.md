# English Class

Reading and writing with AI: a family tutoring applet. One learner's record and tutoring plan live in a family database; this repo holds the generic content (passages, questions, practice exercises, the rubric) and the page.

**Live:** https://shimmycane.github.io/English-Class/

## How to run
Open `index.html` in a browser, or visit the live link. Sign-in with the family login is optional; without it, saves stay on the device.

## Layout
- `index.html`: the applet (intake, critique, sprint, check-in, record).
- `practice/`: quick practice (catch, name, recall, plan, drills, try-these).
- `recommendations/`: what to practise next and what to read.
- `content/`: passages, questions and curriculum, built into `js/` by the scripts in `tools/`.
- `supabase/`: database migrations for the family project (the `ec_` tables).
- `research/`: the research behind the practice exercises, with sources and how sure each finding is.
- `ai/`: the project brief and lessons learned.

Graduated from `ShimmyCane/Index`, `03 Projects/English Class`, on 2026-12-28.

## Story steps (K-5)
`kids/index.html`. Edit `content/k5.json`, then run `python3 -I tools/build_k5.py`.

## Books we read together
`books/index.html`: a lesson per book with large-print worksheets. See `books/README.md`.
