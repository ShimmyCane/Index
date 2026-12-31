# The lesson loop: record, read, choose two, make something

A draft (2026-12-31), not yet tried with a family. It turns an ordinary lesson into ideas for the next one. What to listen for: `chinese_speaking.md`. Recordings, transcripts and reports are private and never go in a repo.

## The loop
| Step | Who | What |
|---|---|---|
| 1. Record | adult | 中文小测 → 📼 Lesson. Tell everyone first. Teach as usual. Save the file |
| 2. Run | adult, on a computer | `tools/lesson/lesson.py` in `ShimmyCane/Chinese-Character-Strokes` (setup in its README). Name the child after hearing the voice clips |
| 3. Read | a fluent adult | Ten minutes with the report. Do the example sentences match the counts? If not, fix the transcript and run again |
| 4. Choose | together | **Two areas at most**, and one adult habit |
| 5. Make | adult, child, Claude | One sheet, one story or one project from the table below |
| 6. Again | | Use it for two weeks. Record again in eight weeks, or sooner if curious. Compare the child only with themselves |

Not every lesson needs recording. Once or twice a month is plenty.

## From the report to the next lesson
| The report shows | It may mean | Sheet | Story | Project together |
|---|---|---|---|---|
| **Adults said it, the child did not** (word list) | heard, not yet owned | five of those characters on a personal sheet | a six-sentence story using each word twice; the child fills the gap aloud | a treasure hunt where the clues are those words |
| **Few linking words** | ideas come as a list | cut-apart strips: 因为 / 所以 / 然后 to glue between two pictures | stop the book and ask 为什么? The next page must start with 因为 | a comic: every arrow between boxes has a linking word |
| **Short utterances** | answers fit in one word | a picture with 谁 · 在哪里 · 做什么 boxes to fill and read out | retell with three cards; the adult adds one piece, the child repeats it longer | cook something; the child gives each step as an order |
| **Only 个** for measure words | the general one does every job | match-up: 只 条 本 张 with animals, books, paper | a zoo or shop story that counts everything | 开小店: things are sold only with the right measure word |
| **English at the same spots** | missing words for that topic | those words, picture beside character | tell it again with the new words | a home picture dictionary; each gap becomes a page |
| **Child rarely starts** | the lesson leaves little room | none: do less paper | the child holds the book and asks | 你当老师: the child teaches a toy for five minutes |
| **Adults go on within five seconds** | thinking time is short | | after a question, count to five on your fingers under the table | a talking stick: only its holder speaks |
| **Mostly one-word or yes/no questions** | not a problem, but it caps the answer | | swap one 是什么 for 你觉得为什么 on each page | an interview: child and adult ask each other three 为什么 |

Counts say *where to look*. "It may mean" is a guess: the example sentences and the person who was there decide.

## Making the sheet
Pick up to ten characters (Ying's template holds five a side). Open `print.html?chars=` plus the characters in [Chinese-Character-Strokes](https://shimmycane.github.io/Chinese-Character-Strokes/). Each needs stroke data; the page can draw no others. Glue-strip and match-up sheets are not in that repo yet: draw them by hand first, and ask for a template only if one gets used twice.

## Asking Claude for ideas
Give it the two areas, the topic and three example sentences, with names taken out. The whole transcript is rarely needed; anything pasted into an AI chat leaves the device. Try:

> A child in a Chinese lesson about ⟨topic⟩ said: ⟨three sentences⟩. We want to practise ⟨area⟩ and ⟨area⟩. Suggest one story of six sentences, one worksheet and one thing to make together, all on the same topic. Simplified characters.

## A worked example (invented)
The lesson was a story about a bear and honey. The report: 蜂蜜 said by adults three times and never by the child, one English word at the same spot, 只 the only measure word. Chosen: **words** and **measure words**.
- Sheet: 蜂 蜜 树 条 只.
- Story: the bear visits a shop and must ask for 一瓶蜂蜜, 两条鱼, 三只小鸟.
- Project: build the shop from boxes; the child is the shopkeeper.

## Limits
The machine's words are a draft and it hears children less well than adults. It cannot judge tones, mood or whether anyone enjoyed it. A lesson with a recorder on the table is not quite an ordinary lesson.

## Keep a profile
After each lesson, add one entry to the learner's private profile file (notes, report, stars with the reason, words with a status, lessons learned, next focus) and draw it again with `tools/lesson/profile.py` (in `ShimmyCane/Chinese-Character-Strokes`). The word map then shows what is used well, what needs work and what to do next. The file and page never go in a repo.

- Give no stars for what a recording cannot show: reading, writing, tones.
- A word is "used well" only for meaning and use, not pronunciation, unless a fluent adult listened.
