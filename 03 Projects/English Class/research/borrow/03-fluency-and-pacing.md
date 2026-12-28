# Fluency and pacing aids: evidence and what to borrow

Date: 2026-12-23

Scope: repeated reading, phrase pacing, read-aloud highlighting, reading while listening, reading rulers and line focus, bionic reading, RSVP, and open-source JS components for these.

Method: web search summaries for each topic, plus page opens where the host allowed them. Two primary-source hosts (journals.sagepub.com and dl.acm.org) did not resolve in this session, so the figures below from those papers come from search snippets and secondary write-ups. Each item says which.

---

## 1. Repeated reading (rereading a short passage to a set level of fluency)

- **Who studied it:** William J. Therrien, 2004, meta-analysis "Fluency and Comprehension Gains as a Result of Repeated Reading" (Remedial and Special Education). National Reading Panel subgroup report on fluency, which covers repeated oral reading.
- **Link:** https://journals.sagepub.com/doi/10.1177/07419325040250040801 (search snippet only; the page did not open in this session)
- **What the evidence says:** Therrien reports a combined fluency effect size of about 0.64 and a comprehension effect size of about 0.42 across studies. The NRP subgroup report gives repeated oral reading effects of 0.55 for accuracy, 0.44 for fluency and 0.35 for comprehension. Gains were larger when students repeated a passage four or more times than with two or three repeats (per a secondary summary of later reviews). Most samples were students with reading disabilities. Effects on comprehension are smaller than on fluency, and gains on new, unpractised passages (transfer) are weaker than on the practised passage. The search did not check the subgroup for typical readers in K-5 or adults.
- **Licence for code:** not applicable (a method, not code).
- **What we could build:** a "read it again" loop on a short passage. Timed first read, device read-aloud or a child read, a second and third read with a words-per-minute readout, then a comprehension question at the end. Make the comprehension question the goal, not the speed number.
- **How I know:** search summary (WebSearch: "repeated reading fluency meta-analysis effect size students"). Secondary copies on ResearchGate and Weebly were seen in results but not used as sources.

## 2. Phrase-cued text (slashes or gaps between phrases) to teach phrasing

- **Who studied it:** Rodgers, 2025, "Pairing phrase-cued text with readers theatre: Effects on reading prosody and automaticity", Journal of Research in Reading. Paula Schwanenflugel's group works on prosody as a link between word recognition and comprehension (search summary of a 2016 review).
- **Link:** https://onlinelibrary.wiley.com/doi/full/10.1111/1467-9817.70002 (search snippet only; full text not opened)
- **What the evidence says:** Rodgers reports that adding phrase-cued text to readers theatre improved prosody more than readers theatre alone. The effect on automaticity was mixed: significant on one measure (WIF), only a non-significant descriptive gain on the MFS total. Schwanenflugel's group treats prosody as a marker of good fluency and a mediator to comprehension. Reported correlations between fluency and comprehension in elementary students are moderate to strong, usually 0.50 to 0.85. None of these checked a direct comprehension outcome for phrase cues alone, so the comprehension link is inferred, not shown.
- **Licence for code:** not applicable.
- **What we could build:** a phrase display option (slashes or small gaps between phrase groups) in the read-aloud page. The device voice pauses at the same marks. Off by default, in ⚙️.
- **How I know:** search summaries (WebSearch: "phrase-cued text prosody reading fluency study Schwanenflugel..."). Full text not opened.

## 3. Reading while listening (audio-assisted reading)

- **Who studied it:** a 2023 systematic review and meta-analysis, "Does Reading while Listening to Text Improve Comprehension Compared to Reading Only?" The authors were not confirmed in this session. A search for Lightbown, Hirsch or Rasinski as authors on audio-assisted reading found nothing.
- **Link:** https://www.researchgate.net/publication/374055410_Does_Reading_while_Listening_to_Text_Improve_Comprehension_Compared_to_Reading_Only_A_Systematic_Review_and_Meta-Analysis (search snippet only)
- **What the evidence says:** 30 studies, N = 1,945, 62 effect sizes. Overall comprehension benefit over reading alone is small: g = 0.18 (SE 0.07, p = 0.01). The benefit appeared limited to certain study conditions (the snippet cut off before naming them). Struggling readers and second-language learners may benefit, but the review says there are too few studies to generalise.
- **Licence for code:** not applicable.
- **What we could build:** the existing device read-aloud voice, with the text on screen and a "follow along" option. Keep it as a choice the child makes, and do not promise a large comprehension gain.
- **How I know:** search summary. The review's abstract and authorship were not opened.

## 4. Karaoke-style word highlighting while read aloud (and gaze-driven highlighting)

- **Who studied it:** Gerbier et al., 2015, "Using Karaoke to enhance reading while listening: impact on word memorization and eye movements" (ISCA SLaTE 2015). Gaze-based word highlighting: Ergonomics, 2025, "Gaze-based word highlighting boosts reading performance: an eye tracking study in second graders" (70 Danish second graders).
- **Links:** https://www.isca-archive.org/slate_2015/gerbier15_slate.html and https://www.tandfonline.com/doi/abs/10.1080/00140139.2025.2514600 (search snippets; neither opened)
- **What the evidence says:** The 2015 study, with 6th graders, found no benefit on orthographic learning. The synchronous condition raised semantic memory by about 10 points over non-synchronous reading. The gaze-based 2025 study found faster reading, shorter fixations and fewer regressions, with pronunciation and comprehension not harmed. But a secondary summary says 61.8% of the children disliked the dynamic highlighting and preferred static text. Another claim that karaoke highlighting had no effect or a negative effect on word meaning comes only from a GitHub issue and could not be verified. Mixed results overall; no large replication found.
- **Licence for code:** not applicable as a study. Code for the highlight itself is ours to write (see item 9 for the browser API).
- **What we could build:** highlight the current word during read-aloud, with an off switch in ⚙️ and a note that some children find it distracting. Do not build gaze tracking; it needs a camera.
- **How I know:** search summaries. The 2025 summary of the child dislike figure is secondary.

## 5. Chunked RSVP (phrase or clause units, with pauses)

- **Who studied it:** a 1984 study in Behavior Research Methods, Instruments & Computers, vol. 16(2), pp. 121-124 (presenting words in clause units gave comprehension gains; pauses at boundaries increased comprehension). Chinese RSVP on a small screen: Journal (Elsevier, Ergonomics-type journal; search snippet did not give the journal name exactly), phrase format at 171 wpm gave higher comprehension than 260 or 350 wpm. A Swedish study of clause and phrase chunks (diva-portal, Studia Linguistica Upsaliensia 4) found no significant comprehension difference.
- **Links:** https://link.springer.com/content/pdf/10.3758/BF03202369.pdf ; https://www.sciencedirect.com/science/article/abs/pii/S0141938205000144 ; http://www.diva-portal.org/smash/get/diva2:169379/FULLTEXT01.pdf (search snippets; none opened)
- **What the evidence says:** Chunking at phrase or clause boundaries, with pauses and moderate speed, preserves comprehension better than fast single-word RSVP in the studies found. Results are mixed: the Swedish study found no difference. The studies are old, mostly small, and some were not checked beyond the snippet. Pauses at phrase ends were tested in a 1992 thesis whose outcome was not found.
- **Licence for code:** not applicable.
- **What we could build:** an RSVP mode that shows phrases, not single words, with a pause at each boundary, at a slow default speed. Use it in place of word-by-word RSVP for children.
- **How I know:** search summary (WebSearch: "RSVP chunking phrase-based presentation..."). Journal names and years for the Chinese and Swedish studies were not confirmed.

## 6. Reading rulers and line focus (dimming or highlighting the current line)

- **Who studied it:** Niklaus, Cai, Bylinskii and Wallace, CHI 2023, "Digital Reading Rulers: Evaluating Inclusively Designed Rulers for Readers With Dyslexia and Without".
- **Link:** https://dl.acm.org/doi/10.1145/3544548.3581367 (in search results; host did not resolve in this session, so the paper was not opened). Preprint copy seen in results: https://thereadabilityconsortium.org/wp-content/uploads/2023/08/Digital-Reading-Rulers-Evaluating-Inclusively-Designed-Rulers-for-Readers-With-Dyslexia-and-Without.pdf (not opened)
- **What the evidence says:** 177 participants, 91 with dyslexia. Grey Bar, Shade and Underline rulers raised reading speed for dyslexic readers by roughly 10 to 20 words per minute, with Grey Bar the largest gain. These numbers come from secondary summaries, not the paper itself. Readers without dyslexia were not faster on average, though many preferred rulers. Many participants said they wanted word-level rather than line-level focus. Evidence for dimming-style focus lines specifically is thinner and mostly anecdotal (two commercial blogs). Rulers do not address decoding difficulties (a blog's claim, not checked).
- **Licence for code:** not applicable.
- **What we could build:** an optional reading ruler (grey bar or shade) in ⚙️. Test it with the child first. Do not claim it helps comprehension; the study measured speed.
- **How I know:** search summaries plus the CHI paper's listing in search results. The paper's own text was not read.

## 7. Single-word RSVP (the current app's mode): what the evidence says about its limits

- **Who studied it:** a Computers in Human Behavior paper, 2015, "Rapid serial visual presentation in reading: The case of Spritz" (DOI 10.1016/j.chb.2014.12.043, listed at dl.acm.org; authors not confirmed). A Japanese study on RSVP comprehension, and a study on inferential comprehension under speed and working-memory conditions (ResearchGate listing).
- **Links:** https://www.sciencedirect.com/science/article/abs/pii/S0747563214007663 ; https://www.researchgate.net/publication/328925418_Rapid_serial_visual_presentation_Degradation_of_inferential_reading_comprehension_as_a_function_of_speed (search snippets)
- **What the evidence says:** The Spritz study found lower literal comprehension than traditional reading and higher visual fatigue. Another comparison found better comprehension with scrolling text, and RSVP with lower comprehension and high error rates. Inferential comprehension declined as speed rose. Older work reports higher reading rates with adequate comprehension for a few participants. The evidence favours a comprehension cost at high speeds. Sample sizes were not checked.
- **Licence for code:** not applicable.
- **What we could build:** keep RSVP as a speed mode, not a default. Show a comprehension check after each passage, and cap the default speed low. Do not present it as a comprehension tool.
- **How I know:** search summaries; the Spritz paper's abstract was not opened.

## 8. Bionic reading (bolding the first part of each word)

- **Who studied it:** several small studies. Joshua Snell, 2024, Acta Psychologica (32 participants, 100 paragraphs; per search summary). A 2025 SAGE Open eye-tracking study, "Usability of Bionic Reading on Different Mediums" (Možina, Kovačević, Blaznik; search summary). A 2026 Journal of Computer Assisted Learning study on EFL learners, "The Effects of Bionic Reading on EFL Learners' Academic English Reading" (Wang). A 2026 registered report of 90 skilled adults (per search summary).
- **Links:** https://onlinelibrary.wiley.com/doi/10.1002/jcal.70354 ; https://journals.sagepub.com/doi/10.1177/21582440251376158 (search snippets; not opened)
- **What the evidence says:** Mostly null for typical adult readers. The SAGE Open 2025 study found no significant difference in speed or comprehension. Snell found no reliable advantage. A 2026 registered report reportedly had about 95% comprehension in every condition, a ceiling that could hide differences. A Readwise analysis of 2,074 testers found no evidence of an effect on speed or comprehension, but it is a company blog. A secondary write-up says comprehension dropped on easy text in the bionic format, which conflicts with Readwise; not checked. The only positive result is one 2026 EFL study. Claims of benefit for ADHD or dyslexia came from blogs with no peer-reviewed support found.
- **Licence for code:** not applicable.
- **What we could build:** nothing as a default. If the family wants to test it, make it an optional ⚙️ toggle with a result check. Do not present it as a reading aid for children.
- **How I know:** search summaries; blog sources (Readwise, Focus-Word, Ask Finn) were seen but not treated as evidence.

## 9. Open-source JS components (licences checked where stated)

- **LSaiko/rsvp-speed-reader**: https://github.com/LSaiko/rsvp-speed-reader. Zero-dependency RSVP reader using the Optimal Recognition Point algorithm. Single HTML file, plain JS. **Licence: MIT**, confirmed on the repo page. PDF and DOCX parsers load from a CDN when needed. Good base for item 5 or 7.
- **OpenSpritz**: https://github.com/brandly/OpenSpritz (search result; also listed as TheSavior/OpenSpritz). A bookmarklet that adds Spritz-style RSVP to a page. **Licence: not confirmed** (search summary said MIT but the page was not opened).
- **Reading-Ruler (codebunny20)**: https://github.com/codebunny20/Reading-Ruler. Dims the page and highlights the active line, with keyboard shortcuts. Search summary said MIT. **Not confirmed:** the GitHub fetch returned 404 in this session.
- **orentrutner/reading-ruler**: https://github.com/orentrutner/reading-ruler. A browser add-on that highlights the row under the cursor. Search summary said GPL-3.0. **Not confirmed**; the page was not opened. Not a bookmarklet, so less useful to us.
- **Web Speech API word boundaries (for karaoke highlighting, item 4)**: MDN `SpeechSynthesisUtterance` `onboundary` event, https://developer.mozilla.org/docs/Web/API/SpeechSynthesisUtterance (MDN pages in search results; not opened). A July 2025 blog by dbushell uses the CSS Custom Highlight API for the highlight: https://dbushell.com/2025/07/26/text-to-speech-synthesis/ (not opened). Licence: not applicable to the MDN docs; the blog's code licence is not confirmed. Boundary timing varies by browser and voice, and MDN marks the event as limited availability.
- **What we could build:** write our own highlight and phrase display (about 100 lines of vanilla JS) rather than import a component. That keeps the licence clear and matches the zero-server, plain-JS rule.
- **How I know:** WebSearch summaries; MIT for LSaiko confirmed by WebFetch of the repo page.

---

## Top 3

1. **Repeated reading (item 1).** It has the clearest effect on comprehension of the items here (about 0.42 in Therrien's meta-analysis), it needs no new technology, and it fits the existing read-aloud voice. Caveat: the evidence comes mostly from students with reading difficulties.
2. **Phrase-cued text (item 2).** The 2025 Rodgers study shows a real gain in prosody, the phrasing skill that the Schwanenflugel group ties to comprehension. It is cheap to build as a display option. Caveat: the direct comprehension effect is not shown.
3. **Reading while listening (item 3).** The 2023 meta-analysis found a small but positive comprehension effect (g = 0.18, 30 studies) and suggests it may help struggling readers. It matches the device voice we already have. Caveat: the effect is small, and the authors are not confirmed.

Why not RSVP or bionic reading: the RSVP evidence leans toward a comprehension cost at high speed, and bionic reading shows null results for typical readers.

## Could not check

- journals.sagepub.com and dl.acm.org did not resolve in this session. The Therrien, Niklaus et al. (CHI 2023) and Spritz papers were not opened; their figures come from search snippets and secondary summaries.
- The GitHub fetch for codebunny20/Reading-Ruler returned 404, so its licence is unconfirmed.
- The 2023 reading-while-listening review's authors and the study conditions were not confirmed.
- Licences for OpenSpritz, orentrutner/reading-ruler, and the CSS Highlight blog code were not confirmed.
