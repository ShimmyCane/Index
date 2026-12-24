# CMU construction: notes for Drawing on Vellum

Status: first pass, general knowledge for drawing. Gathered 2026-12-24. **Every source was seen only as a search result**; the pages could not be opened from this session. It does not replace an engineer or a code check. Sizes as data: `materials.json`.

CMU = concrete masonry unit (concrete block). "Nominal" includes one mortar joint; "actual" is the block itself. CMHA (formerly NCMA) publishes the TEK notes cited below.

## 1. Unit sizes and the 8 in module

- Actual size is usually 3/8 in less than nominal in each direction. [TEK 05-12](https://www.cmha.org/resource/tek-05-12/)
- Common block: nominal 8 x 8 x 16, actual 7-5/8 x 7-5/8 x 15-5/8 (width, height, length). Allowed variation is about 1/8 in. [Angelus Block](https://angelusblock.com/resources/cmu-basics/dimensions-and-sizes/)
- Usual widths: 4, 6, 8, 10, 12 nominal (actual 3-5/8, 5-5/8, 7-5/8, 9-5/8, 11-5/8). The 6, 10 and 12 actual sizes are subtraction, not a listed table.
- **Coursing:** each course is 8 in high, so 3 courses = 2'-0". Lay out wall lengths, heights and openings in multiples of 8 in (full block 16, half block 8) to avoid cut units.

## 2. Mortar joints and bond

- Standard joint 3/8 in. Bed joint is horizontal, head joint vertical.
- Mortar is chosen by type. For walls at or below grade, sources point to Type S or M. [Mason Contractors](https://masoncontractors.org/technical-talks/choosing-the-best-mortar-for-your-project)
- **Running bond:** head joints offset at least 1/4 of the unit length; half bond (8 in) is the usual one. **Stack bond** (joints in line) is weaker and needs horizontal reinforcement. [TEK 14-06](https://www.cmha.org/resource/tek-14-06/)

## 3. Grout and reinforcement

- **Grout** fills chosen cells around bars. It is not concrete and not mortar (ASTM C476).
- **Vertical bars** sit in grouted cells, typically at corners, jambs, ends, beside control joints and at a regular spacing. One source says 8 in walls are often limited to 48 in on center; the engineer sets it. [Structure](https://structuremag.org/?p=25046)
- **Joint reinforcement** (wire in the bed joint) is typically every 16 in, that is every second course. [Masonry Advisory Council](https://masonryadvisorycouncil.org/wp-content/uploads/2024/01/Horizontal-Reinforcement_2022.pdf)

## 4. Bond beams

- A course of U-shaped or knock-out units with horizontal bar, grouted. Usual places: top of wall, floor and roof bearing, top of parapet.
- Roof or floor framing may bear on it, hang from it, or bolt to it with a ledger. Keep wood off bare block (moisture). [TEK 05-07A](https://www.cmha.org/resource/tek-05-07a/)

## 5. Lintels over openings

- Kinds: CMU lintel (bond beam units, grouted, with bar), precast concrete, steel angle. [TEK 17-02A](https://www.cmha.org/resource/tek-17-02a/)
- A TEK design example uses 4 in bearing at each end; ordering length = clear span + 8 in. [TEK 17-01D](https://www.cmha.org/resource/tek-17-01d/)
- At an exterior lintel, show flashing with end dams and weeps above it.

## 6. Control joints

- Planned vertical breaks so shrinkage cracks happen where you choose.
- Rule of thumb (credited to NCMA TEK 10-2C in a search summary): spacing no more than 25 ft or 1.5 x wall height, whichever is less, assuming a minimum of joint reinforcement. Check the current [CMU-TEC-009](https://www.cmha.org/resource/cmu-tec-009/).
- Also consider: changes in wall height or thickness, near openings, near corners. Keep bars and grout around openings intact.

## 7. Insulation and moisture

**Single wythe** (one block thick): the block is the wall and the finish. Water control relies on water-repellent block and mortar, a coating or stucco, good joints, and flashing with weeps. Insulation goes in the cells or as rigid board inside; batts are advised against. [TEK 19-02B](https://www.cmha.org/resource/tek-19-02b/)

**Cavity wall** (two wythes, or CMU backup with veneer): water gets through the outer wythe, runs down the air space and leaves at flashing and weeps. Usual cavity 2 to 4-1/2 in, with at least 1 in clear air if there is rigid insulation. [TEK 19-05A](https://www.cmha.org/resource/tek-19-05a/)

- **Flashing** at wall base, over openings, under sills, at roof lines and under copings. Carry it out past the face to drip, with end dams where it stops.
- **Weeps** just above flashing, no more than 32 in apart (same TEK; a code limit of 33 in was also reported).

## 8. Parapets and roof edges

- A parapet is wall above the roof, wet on both sides. Show: coping (metal or precast) with drips on both sides, through-wall flashing under it, sealed where bars or anchors pass through, bond beam, and roofing carried up the inside face with counterflashing. [IMI cap detail](https://imiweb.org/?p=38150), [TEK 19-05A](https://www.cmha.org/resource/tek-19-05a/)
- Through-wall flashing breaks the mortar bond, so the engineer must allow for it.
- Low roof edge: bond beam, anchor bolts, treated plate or ledger, framing connection, edge metal.

## 9. Footings

- Usually a concrete strip footing under the wall, with dowels up into grouted cells.
- Rule of thumb: width about 2 x wall thickness, depth about equal to wall thickness. Soil and load decide the real size. [Fine Homebuilding](https://www.finehomebuilding.com/project-guides/foundations/building-a-block-foundation)
- Bottom at or below the local frost depth. Ask the building department. [IRC chapter 4](https://codes.iccsafe.org/content/IRC2015P3/chapter-4-foundations) (an old edition; use the one adopted locally).
- Below grade show damp proofing or waterproofing and drainage.

## 10. Fire and sound, overview only

- **Fire:** rating depends on equivalent thickness (how much solid material the unit holds) and aggregate type; grouting solid raises it. Tables are not copied here. [TEK 07-01D](https://www.cmha.org/resource/tek-07-01d/)
- **Sound:** heavier walls block more airborne sound (higher STC). Sealed joints matter. [TEK 13-01D](https://www.cmha.org/resource/tek-13-01d/)

## 11. What the drawing shows

- **Plan:** a horizontal cut, commonly about 4 ft above the floor (some use 4'-6"). Cut things get heavy lines and hatch; things below are seen in light lines; things above are dashed. The cut height should be adjustable, to catch high or low windows. [Floor plan](https://en.wikipedia.com/wiki/Floorplan)
- **Section and elevation:** choose where the cut is and how far to look beyond it (view distance). An elevation cuts nothing.
- **Wall section:** one vertical slice from footing to parapet: courses, grout and bars, bond beams, flashing, insulation, floor and roof, grade, height dimensions.
- **CMU hatch:** by common practice, diagonal lines inside the cut face; the same pattern for any thickness. Larger scales may show face shells, cells and joints; grouted cells are filled with stipple. Offices differ, so put a legend on the sheet. [Autodesk forum thread](https://forums.autodesk.com/t5/visual-lisp-autolisp-and-general/hatch-pattern-help/td-p/13691288), [Designing Buildings](https://www.designingbuildings.co.uk/wiki/Standard_hatching_styles_for_drawings)

## Not confirmed

- **Everything above:** no page was opened. To open them, the session's network settings must allow hosts such as `www.cmha.org`.
- Actual sizes of 6, 10, 12 in and half units (arithmetic).
- Face shell and web thickness, core sizes, unit weights: left out (ASTM C90, not read).
- Control joint spacing against the current CMHA edition; other sources say 20 ft.
- Lintel bearing, bar spacing, footing sizes: set by the engineer and local code.
- STC and fire-rating numbers: left out.
- CMU hatch as a written standard: none found. It looks like the brick hatch in `05_materials`, so the legend or line spacing has to tell them apart.
- Grouted-cell stipple and dashed-above conventions: general drafting practice, only partly sourced.
