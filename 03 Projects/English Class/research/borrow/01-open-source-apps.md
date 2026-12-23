# Open-source reading and writing apps to borrow from

> Correction (2026-12-23): Reading Robot has no licence file (see README.md in this folder). Treat it as ideas only.

Date: 2026-12-23

Items are ordered by usefulness to the English Class tutor. "Opened" means the GitHub or project page was read during this search. "Search only" means the fact came from a search result summary and was not checked on the page.

## 1. 02Books

- **Author:** sofignatova (individual)
- **Link:** https://github.com/sofignatova/02books
- **Licence:** MIT (stated on the repo page)
- **What it does:** A free web app where a parent combines sight words into sentences and keeps track of which words the child is working on.
- **What we could borrow:** The sentence-from-known-words builder and the simple "words being worked on" list. This fits our put-words-in-order activity and could feed it words the learner has already met.
- **How I know:** Opened the GitHub page. The tech stack is not stated on the page; the folder names (`appengine`, `fe`, `server`) are guesses and were not confirmed.

## 2. Reading Robot

- **Author:** EDesign Lab (EDesignLabs)
- **Link:** https://github.com/EDesignLabs/reading-robot
- **Licence:** MIT (stated on the repo page)
- **What it does:** An iPad and web app that gets a child reading actively through an interactive "companion".
- **What we could borrow:** The layout of a standalone HTML/JavaScript front end with no install step, which matches our no-build rule. The idea of a companion that prompts active reading may suit our read-aloud lessons. The repo also has an iOS wrapper and a statistics backend; we should not copy the backend, since our app must work with no server.
- **How I know:** Opened the GitHub page.

## 3. ts-fsrs (FSRS spaced-review scheduler)

- **Author:** open-spaced-repetition organisation
- **Link:** https://github.com/open-spaced-repetition/ts-fsrs
- **Licence:** MIT (per the repo sidebar)
- **What it does:** A TypeScript library that schedules review of flashcards. For each card it shows the next state for each rating, then applies the rating the learner picks.
- **What we could borrow:** The idea of previewing each outcome and scheduling "ideas return later" from the teaching rules. We would port the logic to plain JavaScript rather than add a build step. Its MIT licence is compatible with our GPL-3.0 repo, but any copied code must keep its licence notice.
- **How I know:** Opened the GitHub page. The companion parameter trainer (`@open-spaced-repetition/binding`) was seen on the page but not examined.

## 4. BlitzReading

- **Author:** ck3g (individual)
- **Link:** https://github.com/ck3g/BlitzReading
- **Licence:** MIT (stated in the repo's License section)
- **What it does:** A mobile app (Android and iOS) for practising sight words and tracking how many a child can read.
- **What we could borrow:** The simple count of sight words known, as a progress display in the ⚙️ panel. The app is React Native, so we would borrow the idea, not the code.
- **How I know:** Opened the GitHub page.

## 5. buzzphonics

- **Author:** Tabishsohail (fork of hellodeborahuk/buzzphonics)
- **Link:** https://github.com/Tabishsohail/buzzphonics
- **Licence:** MIT (stated on the repo page)
- **What it does:** A React app for parents and children learning UK Phase 2 and Phase 3 phonics. It has a list of sounds to hear and a flip view that shows a picture instead of the letter.
- **What we could borrow:** The flip-card sound list, showing a picture before the letter so the learner tries first. It is for UK phonics, so the sound list would need changing for our lessons.
- **How I know:** Opened the GitHub page. The README lists games as completed and login as a stretch goal; the games were not inspected.

## 6. ReadAlongs Studio-Web

- **Author:** ReadAlongs project
- **Link:** https://github.com/ReadAlongs/Studio-Web
- **Licence:** MIT (stated on the repo page)
- **What it does:** A web app and embeddable component for making read-along stories, where text is shown alongside audio.
- **What we could borrow:** The idea of text that follows the read-aloud audio, as a read-along view for our lessons. The stack is heavy (Stencil, Angular, Nx, and a Python backend), so we would borrow the idea only.
- **How I know:** Opened the GitHub page.

## 7. phonics-esl

- **Author:** yougotwill (individual)
- **Link:** https://github.com/yougotwill/phonics-esl
- **Licence:** not confirmed (the page does not state one)
- **What it does:** A small React and TailwindCSS tool for practising and reviewing English phonics, based on the Jolly Phonics method.
- **What we could borrow:** The search box over sounds and the light and dark theme saved in localStorage. It does not show exercises or quizzes, so there is little else to take.
- **How I know:** Opened the GitHub page.

## 8. Better Readings

- **Author:** llegomark (individual)
- **Link:** https://github.com/llegomark/betterreadings
- **Licence:** MIT (search result listing only; not opened)
- **What it does:** Generates personalised reading passages for children. It is built with Next.js, React, TypeScript and OpenAI.
- **What we could borrow:** Little. It relies on an AI key, which our app must not hold in the page. It is listed for completeness.
- **How I know:** Search summary only. Not verified on the page.

## 9. Open Phonics

- **Author:** not confirmed
- **Link:** https://open-phonics.pages.dev/about
- **Licence:** not confirmed (the search summary says MIT and a GitHub repo, but I could not check this)
- **What it does (per search summary):** A free, privacy-first web app that teaches children to read, built on Direct Instruction.
- **What we could borrow:** Possibly its Direct Instruction sequence and its privacy approach. This could be a strong match if the claims hold.
- **How I know:** Search summary only. The page did not open: the host did not resolve from this session's network. It needs to be allowed in the session's network settings before it can be checked.

## 10. LearnWords2

- **Author:** hhzl (individual)
- **Link:** https://github.com/hhzl/learnwords2 (URL taken from a search listing; not confirmed)
- **Licence:** MIT (search result listing only; not opened)
- **What it does (per search summary):** A JavaScript Leitner-system word-learning component. Its last push was December 2022.
- **What we could borrow:** A simple box-based review of words as a fallback to the FSRS scheduler, if we want something simpler than FSRS.
- **How I know:** Search summary only. Not verified on the page.

## Gaps

- No open-source reading-comprehension quiz for children, in JavaScript with an MIT or GPL licence, turned up in search. The closest result, word salad (farah-maria/word-salad), is a grammar quiz with no licence shown.
- Two spaced-repetition libraries, fsrs.js and spaced-repetition.js, show conflicting licences between their READMEs (MIT) and npm listings (ISC). Check each LICENSE file before use.
- The StoryWeaver repo (Pratham-Books/storyweaver) returned a 404 when opened, so its MIT licence and details are search-only and not confirmed.
- GCompris, a GPL collection of early-learning activities, came up in a search summary but was not opened.
- Open Phonics could not be opened because its host did not resolve.

## Top 3

1. **02Books** - closest match to our sentence builder, MIT licence, and a simple word-tracking idea.
2. **ts-fsrs** - MIT spaced-review scheduler that fits the "ideas return later" rule; we would port the logic to plain JavaScript.
3. **Reading Robot** - a standalone HTML/JavaScript app with no build step, the closest match to our stack; borrow its structure, not its backend.
