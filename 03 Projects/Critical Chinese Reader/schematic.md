# Critical Chinese Reader

Track: A. Family (Family database, ⚙️ drawer, 48 px targets), with one exception: this is a reading page for an adult first (convo v0.1), children later, so the look is quiet and the text leads. No game styling.

Purpose: Read a writer's original Chinese closely enough to meet their thinking, with English, pinyin and definitions as aids that can be put away.

Status: 0.3.0 (2026-12-26; phase 1 and voice notes built, all six parts of the first book prepared; headless-tested, not yet read on a real iPad)

## The idea

> The reader is not designed to translate Chinese into English. It is designed to help a person enter another person's thoughts through Chinese.

1. First, understand **what** the writer says.
2. Then, understand **how** the writer says it.
3. Finally, understand **why** the writer thinks that way.

**First milestone:** one real family essay, opened on the iPad, gives a meaningful reading. No curriculum, no platform before that.

## How it fits together

```
 essay (private)                                       later phases
      │                                                     ▲
      ▼                                                     │
 PROCESSOR ──► checked by a person ──► ARTICLE ──► READER ──┤── annotations
 split, words, pinyin,                  (JSON)    3 modes   ├── vocabulary, events
 translation, alignment                                     └── practice
```

Articles, vocabulary, annotations and the learner's record are **four separate stores**. They refer to each other by id, and none depends on a screen.

## Reading modes

One page, one settings object. A mode is a preset, not a separate app.

| Mode | iPad landscape | iPhone and iPad portrait |
|---|---|---|
| Compare 对照 | Chinese left, English right, paragraph rows lined up | English under each Chinese sentence |
| Chinese 中文 | Chinese fills the full width; pinyin optional | the same, one column |
| Pinyin 拼音 | Pinyin leads; characters small or tap to show | the same |

- ⚙️ switches: English, pinyin, vocabulary highlights, text size.
- Changing mode keeps the same paragraph in view.
- **Word tap (all modes):** iPad landscape shows the word in a fixed-size panel, so the text does not move. Phone and portrait open the panel inline, under the tapped paragraph. It never leaves the page.
- The panel shows the word, pinyin, meanings, and **the meaning in this sentence** first. Later: Save, Add note, Examples, and Practise writing.
- Tapping an English sentence highlights its Chinese sentence, and the reverse. Phrase to phrase comes in phase 2.

## Data

| Object | Holds | Phase |
|---|---|---|
| Author | id, display name, background | 1 |
| Article | id, author, title, script (traditional or simplified), source note, version, checked state | 1 |
| Paragraph, Sentence | stable id, original text, translation | 1 |
| Token | word or phrase, pinyin per character, position in the sentence, meaning here, checked state | 1 |
| Alignment | groups of tokens matched to a span of the English | 2 |
| Annotation | kind (language, interpretation, personal response), anchor, text, thread | 2 |
| ReadingSession, Event | what was opened, looked up, revealed, and when | 2 |
| Vocabulary | the reader's word record, independent of any article | 3 |
| Exercise | generated practice, with the sentences it came from | 3 to 4 |

Rules for the format:

1. **Ids are stored, never counted.** `p03`, `p03s2`. Felix Gear Wars addresses paragraphs by array position, so an inserted paragraph shifts everything after it.
2. **An annotation is anchored to a sentence id, a character range and the quoted words.** If the essay is corrected, a note whose quote no longer matches is shown as "needs placing", not attached to the wrong words.
3. **Derived files carry a hash of the text they came from.** Matching counts is not enough (see `lessons.md`).
4. **Vocabulary is keyed on word plus reading** (`长|cháng` and `长|zhǎng` are two records), with traditional and simplified forms linked.
5. **Alignment is many to many.** Chinese and English phrases do not pair one to one, and some have no counterpart.

```json
{ "id": "sample", "script": "simplified", "paragraphs": [
  { "id": "p01", "sentences": [
    { "id": "p01s1", "zh": "人生需要不断学习。", "en": "Life requires continuous learning.",
      "tokens": [ { "t": "人生", "py": ["rén","shēng"], "here": "life" },
                  { "t": "需要", "py": ["xū","yào"], "here": "requires" },
                  { "t": "不断", "py": ["bú","duàn"], "here": "continuous" },
                  { "t": "学习", "py": ["xué","xí"], "here": "learning" },
                  { "t": "。" } ] } ] } ] }
```

## The processor

Tried on nine invented sentences on 2026-12-25 (jieba 0.42.1, pypinyin 0.56.0, OpenCC):

- Word breaks were mostly usable, but some were not dictionary words (这条, 很长, 跑得快 kept as single words).
- **Pinyin had real errors.** 很长 came out as *hěn zhǎng* (should be *cháng*). 得好好庆祝 came out as *dé* (should be *děi*), 跑得快 as *dé* (should be *de*). Tone changes were applied to some words and not others (*búyào*, but *bùduàn*).
- The tools were given simplified text. Traditional text needs converting for the lookup, with the original kept for display.

So a machine drafts, a machine checks, and Jimmy checks what is left (convo v0.1):

1. Split into paragraphs and sentences. The joined text must equal the original exactly.
2. Draft word breaks and pinyin with the tools. Claude, in a session, then corrects both in context and writes the translation and the meaning in this sentence.
3. `tools/prepare.py` compares two pinyin tools and the dictionary. It stops if the words do not rebuild the original, and it turns any open disagreement into a question.
4. The reader underlines those words. Jimmy taps "It is right" or "Fix it". His checks are kept apart from the draft (`ccr_checks`).

**Pasted text** gets word breaks (from the browser) and pinyin (pinyin-pro) on the device, marked "not checked". English comes from any AI chat: copy the request, paste the reply. Broken PDF lines are joined. Limit 20,000 characters at a time.

No AI key goes in the page. Dictionary: CC-CEDICT (CC BY-SA 4.0, credit needed), cut down to the words in the article. Add it to `THIRD-PARTY.md` when it comes in.

## Private essays, public code

The repo and its Pages site are public. The essays are private (convo v0.1).

- Texts are in `ccr_articles` in the Family database. The policy checks the **owner role**, not only "signed in". The original text cannot be changed from the browser.
- The family shares one sign-in, and it holds the owner role. Anyone with that password can read the texts. A separate reader sign-in is the fix if that matters.
- After the first load a copy stays on the device and opens without a network. "Sign out" clears it.
- The repo ships one invented sample, so the page always works.

## Phases

**Phase 1, working reader.** One essay; three modes; word tap; sentence highlight; text size; remembered place; the processor and its validator. Notes-for-improvement box in ⚙️.
Done when: Jimmy has read one real essay on the iPad and says whether it was a meaningful reading.

**Phase 2, critical reading.** Notes on a place in the text, by voice or typing, in three kinds (built in 0.2.0). Still to come: phrase alignment; questions and discussion; reading history. Open a PDF or e-book directly.

**Phase 3, personal learning.** Vocabulary across articles; lookup counts; spaced review; worksheets.

**Phase 4, writing.** Character practice, sentence building, stories from collected words, feedback on writing. For handwriting, link to Chinese Character Strokes first: `sheet.html?ch=字` opens a character it already holds; others fall back to its default, so check its `worksheets.json` before linking.

## Learner's record (phase 2 on)

Record behaviour and leave the judgement open. A lookup may be curiosity, checking a nuance, or not knowing.

| Recorded | May suggest |
|---|---|
| Word looked up, or looked up again | unfamiliar, or worth a closer look |
| Pinyin or English revealed | support wanted here |
| Note written | engagement with the writer |
| Word recalled later, or used in writing | retention, active use |

Familiarity says "not yet established" until there is recall evidence.

## Files

The brief suggested `app/`, `components/`, `engine/`, `data/` and `practice/`. This keeps the same separation in plain HTML, CSS and JS with no build step (Index convention). Folders appear when their phase starts.

```
index.html                the reader
css/reader.css
js/settings.js            version, one settings object, errors
js/store.js               device storage, private tables, sync
js/draft.js               pasted text to article; dictionary lookup
js/voice.js               notes dropped on the text: record, speak, type
js/reader.js              text, modes, word panel, checks
js/app.js                 library, settings, sign-in, notes
data/sample.*             invented sample and its marked source
data/dict/                CC-CEDICT in 64 files, loaded on a tap
vendor/                   pinyin-pro (pasted text only)
supabase/                 tables and rolled-back test
tools/                    prepare.py, transcribe.py, build_dict.py
tests/smoke.js            headless check
private/                  real essays (git-ignored, never committed)
```

## Look

Warm paper background, dark ink, one soft accent for the selected word. Large Kai or Song style characters with generous line height, pinyin above the characters by default, at least 48 px between tappable lines. Fonts are the device's own (Kaiti on an iPad), because a private text can hold any character and a list of its characters should not be public.

## Lessons to apply

From the lessons index (Track one family app, plus database) and the four linked repos. Reasons and sources are in `04 AI/Critical Chinese Reader/brief.md` and `lessons.md`.

- W1 Clarify first · W2 Verify on the real iPad · W3 What should never happen · W12 Keep the seed small · W13 Lessons, never the past work
- L1 Content apart from the engine · L2 Content QA · L3 Answers trace to the passage · L5 Stable ids · L10 Feedback on the item · L17 Family details never content
- P1 One gear · P3 Hidden is not removed · P4 One settings object · P6 `minmax(0, 1fr)` · P8 Phone width check · P13 Lock the size of content that swaps · P15 48 px targets · P19 Layout suits the device
- H1 GitHub Pages · H4 No AI keys in the browser · H5 Bundled copy · H6 Classic scripts · H8 Prefix storage keys (`ccr.`)
- S3 RLS with the table · S4 Revoke anon · S5 No email in SQL · S8 Publishable key only · S9 Rolled-back security test (all from phase 2)
- T3 Zero errors, assert numbers · A10 Build number on every link

**Should never happen:** an essay reaches the public repo; the original text is altered; wrong pinyin is shown as checked; a note moves to other words; the app says a word is known or unknown on the strength of one tap.

## Plans

- **Database:** Family project, prefix `ccr_`, two tables live (`database.json`).
- **Feedback:** notes box in ⚙️ from the first build, tagged with article, paragraph, word and mode.
- **Controls:** not a game; none.

## Open questions

None open. Next choice: how to cut the rest of the text, when Jimmy asks.
