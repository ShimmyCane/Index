# Critical Chinese Reader: brief

Status: idea (2026-12-25). Folders, schematic and first questions written. Nothing built. Waiting on `convo/convo v0.1.md`.

## What it is

A reader for a writer's original Chinese, with English, pinyin and definitions as aids that can be put away. Jimmy's brief ("schematic v2") is the architectural direction; `schematic.md` is the current design.

## Decisions so far

- From the brief: the writer is the destination; three modes in one reader; three kinds of note; four separate stores; four phases; first milestone is one real essay read on the iPad.
- Set here, open to change: Track A with a quiet adult look; no build step, so the brief's folder tree is flattened; essays private by default and opened from the device; machine draft, then a person checks.

## Verified and not verified

- Tried: jieba, pypinyin and OpenCC on nine invented sentences. Results in `schematic.md`, The processor.
- Seen on npm only: `cedict-json` 1.3.20251213 (CC-CEDICT, CC BY-SA 4.0). Not installed or tested.
- Not tried: any real essay, any page, any iPad, the database.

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
| T13 | Font subset and licence | WenKai subset for the sample; system font for private text |
| A10 | Build number on every link | From the first build |

## Next

1. Jimmy answers convo v0.1.
2. Process one essay in `private/`, and confirm the doubtful readings.
3. Build phase 1, smoke-test, add the home page tile in the same change.
