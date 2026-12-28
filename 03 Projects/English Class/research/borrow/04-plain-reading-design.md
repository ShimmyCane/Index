# Plain reading design for the English tutor: scouting notes

Date: 2026-12-23

Scope: font, size, line length, spacing, background tint, and decorative distraction for a text-first reading page used by children K-5 and adults.

How these were checked: every item below comes from web search result snippets and secondary summaries. No primary paper or guideline PDF was opened in full with a fetch tool. Where sources disagreed, the disagreement is stated. Treat every number as "to verify in the original" before it goes into the app.

---

## 1. Seductive details: keep decorative pictures and games off the reading screen

- **Finding:** Adding interesting but non-essential material (decorative pictures, extra detail) to a text lesson tends to lower comprehension and recall. A meta-analysis of 39 experimental effects found a significant effect for retention and transfer. Rey's own figures vary by source: one summary gives small to medium for retention and medium for transfer; a ResearchGate abstract gives d = 0.95 for retention and d = 0.83 for transfer. Effects were larger when timing was restricted during learning. Mechanisms include attention distraction, which the review ranks among the stronger explanations.
- **Author / organisation:** Günter Daniel Rey, 2012. *Educational Research Review* 7(3), 216-237. DOI 10.1016/j.edurev.2012.05.003
- **Link:** https://eric.ed.gov/?id=EJ986386 (ERIC record)
- **Evidence strength:** Strong for the general effect (peer-reviewed meta-analysis). Weak for exact effect sizes until the full text is read. The studies are mostly multimedia learning with adults and older students, not K-5 readers.
- **Licence:** Paper, not code. Cite only.
- **Concrete change:** While a story or word is being read, show no decorative pictures, no animated rewards and no game on the same screen. Show a picture only if it is the word or sentence itself. Keep rewards on a separate screen after the reading turn ends. Hide the ⚙️ gear and any mascot during the reading turn if the screen is otherwise clean.
- **How I know:** Search snippets for the ERIC record and the ResearchGate abstract, and an eLearning Coach summary. Full text not opened.

## 2. Font size, line spacing and background: the UK dyslexia style guide

- **Finding:** Dyslexia style guidance is consistent across editions on these points: body text 12-14 pt, or the equivalent 1-1.2em / 16-19 px; line spacing about 1.5; a single plain background with no pictures or patterns; cream or soft pastel rather than pure white, which can look too bright. The 2023 guide says headings should be at least 20% larger than body text. The guide also suggests word spacing at least 3.5 times letter spacing. One unofficial copy gives 3 times, so check the official PDF.
- **Author / organisation:** British Dyslexia Association, Dyslexia Style Guide 2023.
- **Link:** https://cdn.bdadyslexia.org.uk/uploads/documents/Advice/style-guide/BDA-Style-Guide-2023.pdf
- **Evidence strength:** Expert guidance, not a controlled trial. Its numbers are consistent across versions, which is useful, but not proof of reading gains for a given child.
- **Licence:** Guide text is copyright BDA. Quote numbers with a link; do not copy the text. Licence terms not checked.
- **Concrete change:** Our body text is about 1.55rem (about 25px at 16px root), which is already above the 1-1.2em / 16-19px range, so keep it. Set line height to 1.5 if it is not already. Keep the near-white paper or move it to a soft cream (for example a tint around #FBF7EC); do not chase a stronger tint. Keep the page to one plain colour with no background image.
- **How I know:** Search snippets from the official BDA PDF URL and a Worcester University copy of the 2023 guide. The official PDF was not opened.

## 3. Line length: about 55 characters per line for reading on screen

- **Finding:** In Dyson and Haselgrove's 2001 study, about 55 characters per line gave the best comprehension and reading at normal and fast speeds. Very long lines (around 100 characters) hurt comprehension because the eye has trouble finding the start of the next line. Other experiments have recommended 85-100 characters on screen, so the optimum is not settled for every reader. A separate paper compares line length for children and adults online; its title was found but its content was not read.
- **Author / organisation:** Mark C. Dyson and Mark Haselgrove, 2001. *International Journal of Human-Computer Studies* 54, 585-612. DOI 10.1006/ijhc.2001.0458
- **Link:** https://www.semanticscholar.org/paper/The-influence-of-reading-speed-and-line-length-on-Dyson-Haselgrove/602a53a86c84dcdf8b5024c3a2abd2950389b55a
- **Evidence strength:** Moderate. Controlled experiment, but with adults, and the study's details were only seen through summaries. Children may differ.
- **Licence:** Paper. Cite only.
- **Concrete change:** Cap story text at about 55 characters per line on the iPad landscape view and on phones, by setting the text column's max-width in `ch` units (about 55ch). With 1.55rem text this will give a narrower column than full width, which should be fine for a plain page. Check this on iPad in both orientations.
- **How I know:** Search snippets (Semantic Scholar record and a ResearchGate listing). Full text not opened.

## 4. Font: plain roman sans serif beats italic and dyslexia-branded fonts (Rello and Baeza-Yates)

- **Finding:** In Rello and Baeza-Yates's work, readers with dyslexia did better with roman (upright) fonts than italic ones. Only participants with dyslexia significantly preferred sans serif fonts among the fonts tested. Helvetica, Arial, Verdana and Courier were among the recommended fonts in the 2013 ASSETS paper. OpenDyslexic did not significantly improve reading time or eye fixation in the 2016 TACCESS study.
- **Author / organisation:** Luz Rello and Ricardo Baeza-Yates. "Good fonts for dyslexia" (ASSETS 2013), and "The effect of font type on screen readability by people with dyslexia" (ACM TACCESS, 2016).
- **Link:** https://www.changedyslexia.org/publications/pdfs/2013-ASSETS-Good%20Fonts%20for%20Dyslexia.pdf
- **Evidence strength:** Peer-reviewed, but sample sizes and tasks were not read. Mostly adult participants in some studies. Treat as moderate.
- **Licence:** Paper. Cite only.
- **Concrete change:** Keep a plain roman sans serif for story text and never use italics for reading text. Do not switch to OpenDyslexic or other dyslexia-branded fonts on the strength of this evidence.
- **How I know:** Search snippets from the ChangeDyslexia PDF link, a ResearchGate listing, and summaries of the 2016 paper. Full text not opened.

## 5. Andika: keep it, it is a literacy font under an open licence

- **Finding:** Andika is a SIL literacy font. Its letterforms are designed so beginning readers do not confuse them. It covers nearly all Latin and Cyrillic Unicode characters. No outcome trial comparing Andika with other fonts for reading was found in this search.
- **Author / organisation:** SIL International.
- **Link:** https://software.sil.org/andika/
- **Evidence strength:** Design rationale from the publisher. No independent reading-outcome evidence found. Weak as proof of gains; reasonable as a choice.
- **Licence:** SIL Open Font License 1.1. Reserved Font Names "Andika" and "SIL": a modified version cannot use those names. Some aggregator pages list an "Andika Basic" variant and a mixed licence; these look out of date. Check the SIL page before shipping.
- **Concrete change:** Keep Andika as the default. If the font files are bundled, keep the OFL text with them. Do not rename a modified copy to "Andika".
- **How I know:** Search snippet from software.sil.org and a FontSpace listing. Page not opened.

## 6. Atkinson Hyperlegible: an option to test, not a proven improvement

- **Finding:** Designed by the Braille Institute for low-vision readers, with distinct letterforms. The designers reported internal testing with low-vision participants. No published independent study of reading speed or comprehension in children was found. Claims that it helps dyslexic readers are not supported by a found study.
- **Author / organisation:** Braille Institute.
- **Link:** https://www.brailleinstitute.org/freefont (cited in search; not opened). Source files: https://github.com/googlefonts/atkinson-hyperlegible
- **Evidence strength:** Weak for reading outcomes. Good design rationale.
- **Licence:** SIL Open Font License 1.1 (OFL.txt in the GitHub repo). One source says the Braille Institute download form asks for its own licence agreement; check that before bundling.
- **Concrete change:** Do not switch the default on this evidence. If a second font is wanted, offer it under ⚙️ as an A/B choice, with the child's preference recorded, and not a default.
- **How I know:** Search snippets, including the GitHub repo listing. Pages not opened.

## 7. Lexend: reported gains come mostly from its creators

- **Finding:** Lexend's creators report reading-speed gains over Times New Roman. One report gives 20 third graders moving from 110 to 128 words correct per minute. A larger 2019 study of 2,684 students was described in a blog as showing gains for wider widths on proficiency; that summary also said the best width varied by reader. Critics note Times New Roman is a weak baseline, so the gain may come from spacing rather than the letterforms. Independent, peer-reviewed confirmation was not found.
- **Author / organisation:** Lexend project (creators' reports). Secondary summaries from lexifont.com and others.
- **Link:** https://lexifont.com/blog/lexend-vs-atkinson-hyperlegible (secondary summary only; the creators' own page was not found in search)
- **Evidence strength:** Weak to moderate, and not independent.
- **Licence:** Not checked.
- **Concrete change:** No change needed. If Lexend is tried, compare it with Andika at the same size and spacing on the same children before switching. The 20-child number should not drive a decision.
- **How I know:** Search snippets from blog summaries only. No primary source opened.

## 8. Dyslexie: no benefit found in children

- **Finding:** A study of the Dyslexie font found no benefit for reading in children, with or without dyslexia.
- **Author / organisation:** Published in *Dyslexia* (Springer). Authors not read.
- **Link:** https://link.springer.com/article/10.1007/s11881-017-0154-6
- **Evidence strength:** Peer-reviewed, child sample. Moderate; a single study.
- **Licence:** Font is commercial; paper is cite only.
- **Concrete change:** Do not use Dyslexie or similar branded fonts.
- **How I know:** Search result title and snippet. Page not opened.

## 9. Coloured overlays: no reliable evidence, so do not add them as a reading aid

- **Finding:** A systematic review (Griffiths et al., 2016) of coloured overlays and lenses found three of four colour systems had too little good-quality evidence to recommend them; one concluded there was support. The Irlen-specific trial found no immediate benefit on the reading-rate measure. Proponent work by Wilkins reports benefit for a minority of children, with the colour chosen by the child.
- **Author / organisation:** Griffiths et al., 2016, *Ophthalmic and Physiological Optics*. DOI 10.1111/opo.12316
- **Link:** https://onlinelibrary.wiley.com/doi/10.1046/j.1475-1313.2002.00079.x (Wilkins 2002 review) and https://onlinelibrary.wiley.com/doi/10.1111/opo.12316 (Griffiths 2016)
- **Evidence strength:** Systematic review is moderate to strong for "not proven". Proponent reviews are weaker.
- **Licence:** Paper. Cite only.
- **Concrete change:** Do not add coloured overlays. A soft cream background is a comfort choice, not a claimed reading aid; say so in the notes if asked.
- **How I know:** Search snippets. Pages not opened.

## 10. Letter and word spacing: evidence is mixed, so test rather than guess

- **Finding:** A Rello study ("Size matters (spacing not)", W4A 2013) is cited in secondary sources. One summary says larger font size and increased letter spacing improved readability for both dyslexic and typical readers. The title itself suggests the spacing result is weaker than the size result. I could not confirm the spacing result against the paper.
- **Author / organisation:** Luz Rello, Martin Pielot, Mario Marcos and Roberto Carlini. W4A 2013.
- **Link:** Title found in a thesis and a blog reference; no working link verified.
- **Evidence strength:** Weak until read. Treat as unverified.
- **Licence:** Paper. Cite only.
- **Concrete change:** Keep letter spacing at the browser default plus a small increase if the page looks cramped, and keep word spacing larger than letter spacing (see item 2). Do not claim a gain from letter spacing without a test on our own readers.
- **How I know:** Search snippets and a thesis summary. Not opened.

---

## Top 3

1. **Seductive details (Rey 2012):** keep pictures, animations and games off the reading screen. Strongest evidence for the plain-page goal.
2. **BDA Dyslexia Style Guide 2023:** keep text around 1.55rem, line height 1.5, a single plain background, and soft cream over pure white.
3. **Dyson and Haselgrove 2001:** cap story lines at about 55 characters.

## Not checked

- No full paper was read. All findings come from search snippets and secondary summaries.
- Rey 2012 effect sizes disagree between sources (d = 0.95 and 0.83 vs. "small to medium"); the full text needs reading.
- The BDA word-to-letter spacing ratio is 3.5 in the one official copy I could see, but one unofficial copy says 3. Check the official PDF.
- Dyson and Haselgrove's optimum is contested by other studies (85-100 characters on screen). Test on iPad with children.
- The Rello 2016 TACCESS sample sizes, the Lexend creator trial, and the Griffiths 2016 details were not verified in the original.
- Licence of the BDA style guide text, the Braille Institute download form, and the Lexend fonts was not confirmed.
- The "Rello and Bigham 2017 systematic review" named in the brief could not be found; the search turned up Rello and Bigham 2017 on background colours instead, and Rello and Baeza-Yates 2013/2016 on fonts.
- Good examples of text-first reading interfaces were not searched in this pass.
