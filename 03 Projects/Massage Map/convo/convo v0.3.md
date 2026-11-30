# Massage Map: convo v0.3

Date: 2026-11-29. Round 3, after the notes review of 2026-11-29 (build 0.1.0 and the dot map, `brief.md`). Jimmy answers inline under each question. Notes are quoted as they were typed on the device.

## What the notes ask (read from the ⚙️ panel screenshot)

1. **Jimmy, map:** "I see hand, palm side, is there another? I feel like there may be more neck views. I think overall it's good, I'm going to start testing and mapping them."
2. **Jimmy, map side.BL63:** "Actually, I see some links. Move those to the bottom of the notes. Add a summary, and list 3-5 links each."
3. **Jimmy, map head.splenius:** "For each of these positions, please provide links to wiki/blogs/areas for further education. There's a lot of info for me to filter. Separately, create a skill called 'Review Massage Areas [for Ying] [for Jimmy]' to have AI explain those marked areas why certain parts have felt so well."
4. **Jimmy, map (Back):** "Back should have points be mirrored, since our left and right sides may differ materially."
5. **Ying, map sole.KI1:** "In general, allow me to click to add another point anywhere on the image, include descriptions, person, notes, and all others similar to previously established massage points. Track it with the XY locations in the database. Allow future AI to review."

## Where each one stands (checked against the code, 2026-11-29)

- Neck views: Jimmy is mapping them himself. Nothing for Claude to build yet.
- Links per spot: not built. The panel shows three generic links per part (reference, Gray's plates, videos). No summary, no curated list.
- Learning links per position: not built. Same gap as 2.
- Review skill: not built. No skill of that name exists.
- Mirrored back points: not built. Nothing in the code or schematic mirrors the back.
- Click to add a point: not built. The dots come only from the plates and `data/positions.json`.

## Questions for Jimmy

1. **Neck views and the hand plate.** Do you want the hand plate's second view (you asked "is there another?") added after you have mapped the neck, or do you want it as a separate item now? Recommendation: after the neck, so we add the palm-side view once.
2. **Links per spot (notes 2 and 3).** Two things:
   - Where do the links show? My suggestion: under each spot's name in the detail panel, with the summary above them and the links at the bottom, as you asked.
   - Who picks the links? I can research each spot and list 3 to 5 sources with a one-line summary each, checked by opening the page. Anything I can't open is marked "unverified", as the feedback and research rules require. Yes or no?
3. **Review skill (note 3).** Two parts:
   - Where does the AI run? The page can't hold an AI key, so my suggestion is a Claude Code skill that reads the marked areas from the family database and writes an explanation on request, not a button in the page. Agreed?
   - One skill with a person picked when it runs, or two skills named "for Ying" and "for Jimmy"? Recommendation: one skill that takes the person as an argument.
   - Creating a new skill goes in `02 Refs/Skills/` only when you ask for it, so I'll wait for your go-ahead before writing it.
4. **Mirrored back (note 4).** Should the back points be copied to the other side of the spine so each side can be nudged on its own, or should each side be mapped separately? Recommendation: copy them to start, then nudge each side as needed.
5. **Click to add a point (note 5).** Which should it do?
   - A. Save the new point for the person who added it (in their own positions, like a nudge), or
   - B. Add it to the shared list of spots for everyone.
   Recommendation: A first, so nothing shared changes by accident. What should the name be: typed by the person, or chosen from the list?
6. **Ying's note (answered, full text received).** Ying's note is now read in full (note 5 above). It adds: the XY locations go in the database, and future AI must be able to review the added points. That second part joins note 3's review skill, so the points need a stored, readable form. Confirm: should each added point store its name, description, notes, person and XY location, with the same fields as the existing spots?
7. **Panel footer.** The ⚙️ panel says "Family database: this device only, until family sign-in is built" and "Names from: the database. Techniques from: the database." The brief says sign-in and tables are built, but `mm_members` has no rows, so saves still stay on the device. Should the footer say "until the family login is linked" instead? I'll change the text only if you say so.

## Answers

(Jimmy writes here.)
