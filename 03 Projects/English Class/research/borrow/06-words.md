# 06 Words: word-level building blocks to borrow

Date: 2026-12-23

Scope: sight-word lists, phonics and syllable data, pronunciation data, child-friendly dictionaries, and vocabulary teaching methods, for a public GPL-3.0 family reading tutor (static web app, plain JS, offline).

Checking note: two sites that hold the main licence pages were unreachable from this session (newgeneralservicelist.com, simple.wiktionary.org). Their licences are from search summaries only. en.wiktionary.org and en.wikipedia.org also failed to resolve, so the Wiktionary and Dolch statements rest on search summaries. Opened pages are marked "page opened".

---

## 1. CMUdict (CMU Pronouncing Dictionary)

- **Author / organisation:** Carnegie Mellon University Speech Group (maintained on GitHub by cmusphinx)
- **Link:** https://github.com/cmusphinx/cmudict
- **Licence:** BSD-style (Wikipedia and search summaries). Page opened: the README says use "for any research or commercial purpose is completely unrestricted", asks that origin be acknowledged on redistribution, and gives "Copyright (C) 1993-2014 by Carnegie Mellon University". The LICENSE file itself was not read. Versions 0.1 to 0.4 were listed as public domain.
- **Compatible with bundling in GPL-3.0:** Yes in principle. A permissive licence with an attribution duty can sit in a GPL-3.0 repo. Keep the CMU notice in the bundled file and in THIRD-PARTY.md.
- **Size:** not confirmed (page opened shows no sizes or entry count).
- **What we could build with it:** pronunciation for tap-a-word audio hints, rhyme families for word games, and a syllable-count check from vowel phonemes (count the vowel sounds). Could be pre-filtered to the child's word list, so the bundle stays small.
- **How I know:** page opened (GitHub README); search summary (Wikipedia, PyPI wrapper, cmudict-fast LICENSE excerpt).

## 2. New General Service List (NGSL 1.2)

- **Author / organisation:** Charles Browne, Brent Culligan and Joseph Phillips (newgeneralservicelist.com)
- **Link:** https://www.newgeneralservicelist.com/new-general-service-list (search result only; host unreachable from this session)
- **Licence:** Creative Commons Attribution-ShareAlike 4.0 (search summary only, not opened). Share-alike is the thing to check before bundling.
- **Compatible with bundling in GPL-3.0:** Probably, with attribution, but not confirmed here. From memory (not checked in this session): the Creative Commons compatibility list says GPLv3 is one-way compatible with CC BY-SA 4.0. Confirm on the source page and get the attribution text right.
- **Size:** 2,809 words in NGSL 1.2 (search summary). Graded-reader and spoken versions also exist.
- **What we could build with it:** a core high-frequency list for the "I know this word" level, and a check on how much of a child's text is already known. Good match for K-5 leveling.
- **How I know:** search summary only (the official site lists the licence and word count; not opened).

## 3. Pyphen and the LibreOffice hyphenation dictionaries

- **Author / organisation:** CourtBouillon (Pyphen); Hunspell/LibreOffice dictionary authors (dictionaries)
- **Link:** https://github.com/Kozea/Pyphen
- **Licence:** Code is GPL 2.0+ or LGPL 2.1+ or MPL 1.1 (page opened). Bundled dictionaries are GPL, LGPL and/or MPL (page opened). Per-file licences were not checked.
- **Compatible with bundling in GPL-3.0:** Yes for the code, because GPL 2.0+ can be taken as GPL-3.0. Dictionaries need a per-file check before bundling, since the page does not list each file's licence.
- **Size:** not confirmed.
- **What we could build with it:** syllable splitting for the "break the word into parts" tap feature. Pyphen is Python, and the app is plain JS, so run it at build time and save a precomputed syllable table. This keeps the app offline with no runtime dependency.
- **How I know:** page opened (GitHub README); search summary (PyPI metadata).

## 4. Dolch sight-word list (1936)

- **Author / organisation:** Edward William Dolch, "A Basic Sight Vocabulary", Elementary School Journal (1936)
- **Link:** https://en.wikipedia.org/wiki/Dolch_word_list (search result only; host unreachable)
- **Licence:** "Not confirmed" as a licence. Several education sites say the original is out of copyright (search summaries). No legal analysis was found. Modern "Dolch-style" reprints can carry their own copyright, so bundle only the word list itself, typed out fresh, with the source cited.
- **Compatible with bundling in GPL-3.0:** Likely, if the 1936 status holds. Check the US copyright record before relying on it.
- **Size:** 220 "service" words, plus a separate list of 95 nouns (search summary).
- **What we could build with it:** the first sight-word tier. Tap a word to hear it, and mark words the child has learned.
- **How I know:** search summary (secondary educational sites). Not opened.

## 5. Simple English Wiktionary

- **Author / organisation:** Wikimedia Foundation and volunteer editors
- **Link:** https://simple.wiktionary.org (address from search results; not opened, host unreachable)
- **Licence:** Inferred as CC BY-SA (search summary). Wikimedia wikis say content is free to use and share, and Wiktionary data as a whole is CC BY-SA 3.0 and GFDL (search summaries). Not confirmed for Simple English specifically.
- **Compatible with bundling in GPL-3.0:** CC BY-SA content needs share-alike and attribution. Mixing it into a GPL-3.0 bundle needs a licence note. Confirm the exact licence on the Copyrights page before bundling.
- **Size:** not confirmed. A Simple English dump file was not found in search; only the English dump was named.
- **What we could build with it:** tap-a-word meanings written in simple English, for the "what does this mean?" panel. Could be fetched once and cached, or trimmed to the word list.
- **How I know:** search summary only. The licence page could not be opened.

## 6. Fry 1000 Instant Words

- **Author / organisation:** Edward Fry (1979 book "1000 Instant Words"; dates conflict in sources)
- **Link:** https://www.uen.org/earlylearning/word_lists.shtml (search result, not opened)
- **Licence:** Not confirmed. Reprints in "The Reading Teacher's Book of Lists" carry the notice "reprinted with the permission of Edward Fry, copy right holder" (search summary). Treat as all rights reserved.
- **Compatible with bundling in GPL-3.0:** Not without permission. Do not bundle the list. Build a similar list from open sources (NGSL) instead, or ask Fry's publisher.
- **Size:** 1,000 words.
- **What we could build with it:** a second sight-word list for comparison. Not recommended to bundle.
- **How I know:** search summary only.

## 7. Word tiers (Beck, McKeown and Kucan)

- **Author / organisation:** Isabel Beck, Margaret McKeown and Linda Kucan. Book: "Bringing Words to Life" (2002; second edition 2013)
- **Link:** https://www.guilford.com/excerpts/beck8_ch2.pdf?t=1 (search result, not opened)
- **Licence:** Not applicable to the method. The book text is copyright. Use the method, not the text.
- **Compatible with bundling in GPL-3.0:** Yes for the idea. Do not copy the book's word lists or sample definitions.
- **Size:** not applicable.
- **What we could build with it:** three tiers in the app. Tier 1 is everyday words, which rarely need teaching. Tier 2 is high-use words across subjects, taught 5 to 7 a week with kid-friendly definitions. Tier 3 is subject words. Tiering is hard even for experts, so let a teacher or parent move words between tiers.
- **How I know:** search summary (Guilford excerpt, Vocabulary.com, ISBE guide, Hiebert 2020). Not opened.

---

## Not checked

- Hyphenation patterns from TeX (hyph-utf8 and similar) were not searched, so no licence is stated here.
- Word-frequency lists (wordfreq and similar) were not searched.
- The NGSL, Simple English Wiktionary, Dolch and Wiktionary pages could not be opened from this session. The hosts newgeneralservicelist.com, simple.wiktionary.org, en.wiktionary.org and en.wikipedia.org must be allowed in the session's network settings before those licences can be confirmed.
- CMUdict file sizes and the Pyphen per-dictionary licences were not checked.

## Top 3

1. **CMUdict**: permissive BSD-style licence with attribution, no share-alike, and the widest use (pronunciation and syllable counts). Opened and confirmed.
2. **NGSL 1.2**: 2,809 core words under CC BY-SA 4.0, a sound base for leveling. Licence not opened; confirm before bundling.
3. **Pyphen hyphenation data**: GPL-compatible code, with syllable splitting run at build time. Opened and confirmed for code; dictionary files still need a check.
