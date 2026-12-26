# Critical Chinese Reader: brief

Status: 0.3.0 (2026-12-26). Phase 1 and voice notes built; all six parts in the private library (28 words for Jimmy to check); one real chapter prepared and in the private database. Not yet read on an iPad.

## What it is

A reader for a writer's original Chinese, with English, pinyin and definitions as aids that can be put away. Jimmy's brief ("schematic v2") is the architectural direction; `schematic.md` is the current design.

## Decisions so far

- From the brief: the writer is the destination; three modes in one reader; three kinds of note; four separate stores; four phases; first milestone is one real essay read on the iPad.
- Set here, open to change: Track A with a quiet adult look; no build step, so the brief's folder tree is flattened; device fonts only.
- From convo v0.1: texts in the private database and kept on the device; paste a text live; Jimmy reads first, other adults and children later; a machine drafts, a machine checks, Jimmy checks.

## Verified and not verified

- Tried: jieba, pypinyin and OpenCC on nine invented sentences. Results in `schematic.md`, The processor.
- Tables: rolled-back test 9 of 9; on the live tables, no sign-in is refused and another account sees no rows. Stored texts match the files by hash.
- Page: `tests/smoke.js` 59 of 59 with the sample, and again with the real chapter (privately), at iPad and phone sizes with a fake database.
- Voice notes: rolled-back test 8 of 8; page test 78 of 78 with a fake microphone; one English clip went through the live bucket, Whisper and the table correctly, then was removed. Chinese speech is not tested.
- Not tried: a real iPad or iPhone, a real sign-in from the page, Safari's own word breaks for pasted text.
- The translation was written by Claude and read by nobody else yet.

## Lessons to apply

| Id | Lesson | How it applies here |
|---|---|---|
| W1 | Clarify before building | Convo v0.1, four questions |
| W2 | Verify on the real thing | Phase 1 is done when an essay is read on the iPad |
| W3 | What should never happen | List in the schematic; each is a test |
| W12 | Keep the seed small | Phase 1 only; later folders are not made yet |
| W13 | Lessons, never the past work | No essay text in notes or convo |
| L1 | Content apart from the engine | Article JSON; the reader knows no essay |
| L2 | Content QA is its own discipline | Validator: joined tokens equal the original, one syllable per character, unique ids |
| L3 | Answers trace to the passage | An exercise keeps the sentence ids it came from |
| L5 | Stable ids | Stored paragraph and sentence ids |
| L10 | Feedback on the item | Notes carry article, paragraph, word, mode |
| L17 | Family details never content | Author and reader names are not in the repo |
| P1 | One gear, lower right | ⚙️ drawer; keep it off the last line of text |
| P3 | Hidden is not removed | English and pinyin always come back from ⚙️ |
| P4 | One settings object | A mode is a preset of it |
| P6 | `minmax(0, 1fr)` | Compare columns |
| P8 | Phone width check | 390, 768 and 1180 px |
| P13 | Lock the size of content that swaps | Fixed word panel on iPad landscape |
| P15 | 48 px targets | Line height gives each word room |
| P19 | Layout suits the device | Side panel on iPad, inline on phone |
| H1 | GitHub Pages | Hosts the page; essays do not go there |
| H4 | No AI keys in the browser | Processing happens in a Claude session |
| H5, H6 | Bundled copy, classic scripts | The sample opens from a double-click |
| H8 | Prefix storage keys | `ccr.` |
| S3, S4, S5, S8, S9 | Database rules | Phase 2, with owner or role policies |
| T3 | Zero errors, assert numbers | Token count on screen equals the article's |
| T13 | Font subset and licence | Not used: device fonts, so no character list of a private text is published |
| A10 | Build number on every link | From the first build |

## Next

1. Jimmy reads the chapter on the iPad and works through the words to check.
2. Read his notes and checks (`ccr_checks`, `gen_notes`), and put general fixes into `tools/prepare.py`.
3. Cut and prepare the next chapters when he asks.
4. Open a PDF directly; then phase 2.
