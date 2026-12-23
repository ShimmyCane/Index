# Gravity and structure: notes for Drawing on Vellum

Status: first pass, college-intro level. Numbers marked "assumed" are my choices for the worked examples, not facts about the world. Source status is given in the list at the end.

## 1. What gravity does to a detail or object

**Loads.** A *dead load* is the weight of the thing itself (framing, finishes, the object). A *live load* is what people or contents add (furniture, people, stored goods). Floor loads are often written in pounds per square foot (psf). Source for the design values: see section 2.

**Load path.** Weight goes from the top down through each part to the ground. A check is: for every part, can you name what it sits on, and what holds it up?

**Centre of gravity and tipping.** Tipping happens when the overturning moment beats the restoring moment. For a block of weight W, half-width a, and push height H (sitting on a flat floor):

- Tips when F × H = W × a, so F = W × a / H.

Worked example (assumed numbers): a cabinet W = 200 lb, width 12 in so a = 6 in, centre of gravity 18 in up, pushed at 18 in.
F = 200 × 6 / 18 = 1200 / 18 = 66.7 lb. A push above about 67 lb tips it.

**Bending and deflection.** A uniform load w on a simply supported span L gives:

- Maximum moment M = w L² / 8.
- Midspan deflection Δ = 5 w L⁴ / (384 E I), where E is stiffness of material (psi) and I is second moment of area (in⁴).
- Source: [LBCC structural design, ch. 10](https://lbcc.pressbooks.pub/structuraldesign/chapter/chapter-10-deflection-in-simple-beams-2/) and [SimScale deflection note](https://www.simscale.com/docs/simwiki/fea-finite-element-analysis/what-is-deflection/). Both search result only.

Worked example (assumed): a 2×10 joist, actual size 1.5 × 9.25 in, span 12 ft = 144 in, spacing 16 in, floor live load 40 psf, dead load 15 psf, E = 1.6 × 10⁶ psi (assumed; not checked for any species).
- Per foot of joist: live = 40 × 16/12 = 53.3 plf; dead = 15 × 16/12 = 20 plf; total 73.3 plf.
- M = 73.3 × 12² / 8 = 73.3 × 144 / 8 = 1320 lb-ft = 15 840 lb-in.
- I = 1.5 × 9.25³ / 12 = 1.5 × 791.45 / 12 = 98.9 in⁴.
- Live-only deflection: w = 53.3 / 12 = 4.44 lb/in. Δ = 5 × 4.44 × 144⁴ / (384 × 1.6×10⁶ × 98.9) = 9.56×10⁹ / 6.08×10¹⁰ = 0.157 in.
- Limit L/360 = 144 / 360 = 0.40 in. Passes with room (L/Δ ≈ 916).

**Shear.** Maximum shear at the support V = w L / 2 = 73.3 × 12 / 2 = 440 lb. For a rectangle the average shear stress is τ = 1.5 V / A = 1.5 × 440 / (1.5 × 9.25) = 47.6 psi. Compare to the allowable shear for the material from its own design code (not checked here).

**Bearing.** The end reaction (440 lb above) on a bearing 1.5 in × 3.5 in gives 440 / 5.25 = 84 psi. Compare to the allowable bearing stress for the wall plate (not checked here).

**Buckling.** A slender column under compression fails at the Euler load P = π² E I / (K L)², where K is the effective length factor and L the length.

- K = 1 for pinned ends, about 0.5 for fixed ends, 2 for a free-standing column. Source: [Purdue column buckling notes](https://purdue.edu/freeform/me323/wp-content/uploads/sites/2/2024/06/column_buckling.pdf), search result only. The Wikipedia page for Euler's critical load was not reachable from this session.

Worked example (assumed): a 2×4 stud, actual 1.5 × 3.5 in, buckling about the weak axis, 8 ft = 96 in, pinned ends, K = 1, E = 1.6×10⁶ psi.
- I = 3.5 × 1.5³ / 12 = 0.984 in⁴.
- P = 9.87 × 1.6×10⁶ × 0.984 / 96² = 1.55×10⁷ / 9216 = 1686 lb.
- Real studs fail below this because of imperfections and short-column effects. Search snippets name J. B. Johnson's formula for short columns (source as above, search result only; formula not stated here).

## 2. Typical design numbers

- Office live load: 50 psf uniform, plus a 2000 lb concentrated load. Source: [2024 IBC structural extract](https://www.iccsafe.org/wp-content/uploads/2024-IBC-Structural.pdf), search result only.
- Residential dwelling and sleeping units: 40 psf. Source: [ICC IBC interpretation 37-07](https://www3.iccsafe.org/cs/committeeArea/pdf_file/BU_06_37_07.pdf), search result only; this is the 2006 edition, so check the current one.
- Partition allowance: 15 psf, not reducible (2024 IBC). Source as for office load, search result only.
- Deflection, floors: L/360 under live load, L/240 under dead plus live. Sources: [Florida Building Code table 1604.3 (2007 supplement)](https://floridabuilding.org/FBC/thecode/Code_Dev_2007_supplement/TABLE_1604.3.pdf) and [NYC admin code](https://codelibrary.amlegal.com/codes/newyorkcity/latest/NYCadmin/0-0-0-177201), both search result only. Not confirmed for the current IBC floor row.
- Unit weights: normal concrete about 150 pcf; structural steel 490 pcf. These came only from secondary search snippets; I could not tie them to a specific ASCE 7 table page. **Not confirmed** until read in ASCE 7.
- Roof snow: site-specific from ASCE 7 ground snow maps. **Not confirmed**; no number given.

## 3. Ways to compute it in a browser

**(a) Closed-form hand checks.** The formulas above. Fast and clear. Good for one member. Cannot handle a frame, several loads at once, or a detail where parts push on each other.

**(b) 2-D frame and truss stiffness method.** Each member gets a small stiffness matrix; they are assembled and solved for displacements, then forces. Good for a frame or truss drawn in elevation. Cannot say anything about joints that slip, dynamics, or real material failure without extra work. No source fetched for this method; it is standard textbook material.

**(c) Rigid-body engines.** These simulate boxes and bodies that bounce, slide and stack.
- **Matter.js**: MIT licence, 2-D only, for the web. [GitHub page](https://github.com/liabru/matter-js), read. Size not confirmed.
- **Planck.js**: GitHub page says MIT ([piqnt/planck.js](https://github.com/piqnt/planck.js), read). An older early release was reported as zlib in a search snippet, so check the LICENSE in the exact version. 2-D, a port of Box2D. npm size not confirmed.
- **Rapier**: Apache-2.0, 2-D and 3-D, WebAssembly builds. Source: search result only ([rapier.js docs](https://docsearch.algolia.com/mcp/docs/repo/dimforge/rapier.js) snippet; the rapier.rs site could not be reached). Size not confirmed.
- **cannon-es**: MIT licence, 3-D. Source: [npm listing](https://npmjs.com/package/cannon-es), search result only. Snyk rates it inactive, last version 0.20.0 dated 08/2022 (search result only). npm page itself returned 403 to fetch.

What they can say: whether a stack topples or slides, roughly; contacts and friction. What they cannot say: real stresses, deflections in code units, or whether a detail meets code. Their numbers depend on settings the user picks, so they are for feel, not proof.

**(d) Position-based dynamics and Verlet.** Each step predicts where each point goes, then moves points back to satisfy distance and contact rules a few times. The original method is Müller et al., with cloth as the first use ([search result only](https://alecjacobson.com/seminar/mueller-et-al-2007.pdf); the PDF could not be opened; the paper year appears as both 2006 and 2007). Jakobsen's 2001 GDC talk popularised the Verlet form ([search result only](https://edelkas.github.io/n/files/bib/jakobsen.pdf)). Good for cloth, ropes, soft and tied bodies; cheap and stable. Cannot give accurate forces in a beam; stiffness depends on iteration count. Jakobsen did not use it for true rigid bodies.

## 4. Tests we could offer

1. **Tipping check.** Draw a tall object (shelf, cabinet, pier) with its centre height and base width. Program needs: part weights from box size and assumed density, base width, centre height. Would see: the push force that tips it. Does NOT prove: it stands in wind, an earthquake, or on soft ground.
2. **Joist deflection check.** Draw a joist between two supports with spacing and span. Program needs: section size, species E, live and dead psf. Would see: deflection against L/360. Does NOT prove: the lumber grade, bending strength, or connections.
3. **Beam bearing check.** Draw the beam end on a wall plate. Program needs: end reaction and bearing area. Would see: bearing stress. Does NOT prove: the wall can carry it, or the allowable value is right.
4. **Stud buckling check.** Draw a wall stud with its ends and height. Program needs: section, end support type, E. Would see: Euler load against applied load. Does NOT prove: bracing, knots, or any short-column failure.
5. **Load path trace.** Draw a roof-to-foundation section. Program needs: which parts touch which. Would see: a highlighted path, and a warning if a part has nothing under it. Does NOT prove: the path is strong enough.
6. **Stack and topple (rigid-body run).** Stack boxes on a floor and push. Program needs: box sizes, a density, friction. Would see: whether it falls. Does NOT prove: any code requirement; it is a teaching view.

## 5. Tangential ideas

- A "show your arithmetic" panel: each check prints its formula and the numbers, so the architect can check by hand.
- Units switch, imperial first, with a warning when inches and feet are mixed (a source notes this error is common, search result only).
- A "what it cannot say" line beside every result, following the owner's preference to show the limits with the result.
- Read the Johnson and Euler column formula pair as one tool for short and slender members.
- Mark the drawing with the load path arrows, so the architect can see weight move down the page.

## 6. Sources

- [matter-js GitHub](https://github.com/liabru/matter-js): read. MIT licence, 2-D.
- [planck.js GitHub](https://github.com/piqnt/planck.js): read. MIT named; older zlib note from search only.
- [Rapier docs](https://rapier.rs/docs/): not opened (DNS failure). Apache-2.0 and WASM details from search result only.
- [cannon-es npm](https://www.npmjs.com/package/cannon-es): not opened (403). MIT and maintenance notes from search result only.
- [LBCC beam deflection](https://lbcc.pressbooks.pub/structuraldesign/chapter/chapter-10-deflection-in-simple-beams-2/): search result only. Beam formula.
- [SimScale deflection](https://www.simscale.com/docs/simwiki/fea-finite-element-analysis/what-is-deflection/): search result only. Beam formula.
- [UC Davis beams deflection PDF](https://sokocalo.engr.ucdavis.edu/~jeremic/Classes/ENG104/Beams_deflections.pdf): search result only. Beam formula.
- [Purdue column buckling](https://purdue.edu/freeform/me323/wp-content/uploads/sites/2/2024/06/column_buckling.pdf): search result only. Euler and K values.
- [2024 IBC structural extract](https://www.iccsafe.org/wp-content/uploads/2024-IBC-Structural.pdf): search result only. Office load, partition load.
- [ICC IBC interpretation 37-07](https://www3.iccsafe.org/cs/committeeArea/pdf_file/BU_06_37_07.pdf): search result only. Residential 40 psf.
- [Florida table 1604.3](https://floridabuilding.org/FBC/thecode/Code_Dev_2007_supplement/TABLE_1604.3.pdf): search result only. L/360, L/240.
- [NYC admin code](https://codelibrary.amlegal.com/codes/newyorkcity/latest/NYCadmin/0-0-0-177201): search result only. Floor deflection.
- [Mueller et al. 2007 PDF](https://alecjacobson.com/seminar/mueller-et-al-2007.pdf): search result only; not opened (DNS failure).
- [Jakobsen 2001 paper](https://edelkas.github.io/n/files/bib/jakobsen.pdf): search result only. Verlet context.

## Not confirmed

- Current IBC floor deflection row (2024 edition).
- Concrete 150 pcf and steel 490 pcf: secondary sources only.
- Roof snow values.
- npm package sizes for all engines.
- Rapier and cannon-es licences from their own pages.
- Euler and Wikipedia pages: not opened.
- E = 1.6×10⁶ psi and the 15 psf dead load are assumptions, not checked for any real lumber.
