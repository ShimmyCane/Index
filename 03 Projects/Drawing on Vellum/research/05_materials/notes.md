# Materials research: what the app needs to know

Status: draft, college-intro level. Values are **typical**, not design values. For any real structure, use the product datasheet or the code the project falls under.

**How sources were checked this session.** Every page fetch failed (the Engineering ToolBox, Wikipedia and USDA hosts did not resolve from this session's network). So every source below is marked **search result only**: the numbers come from search snippets, not from opening the page. Where a number was not confirmed, the table says "not confirmed" and the JSON holds `null`. Engineering ToolBox should be allowed in the session's network settings before this is finished properly.

**Rule used for the JSON.** A number is stored only when one named source gives it and at least one other source agrees within about 10%. Ranges and sources that disagree stay `null`. Conversions: 1 lb/ft3 = 16.018 kg/m3; 1 GPa = 145.04 ksi; 1 ksi = 6.895 MPa; 1 W/mK = 6.93 Btu-in/(h-ft2-F); temperature change: divide per-K values by 1.8 for per-F values.

---

## 1. The properties that matter

- **Density** (mass per volume). Sets self-weight: how heavy a beam, wall or model part is. Also sets how much a support must carry.
- **Stiffness, Young's modulus E.** How much a part bends or stretches under load. Decides deflection, sag and whether a model wobbles.
- **Strength.** The load before failure. Bending (modulus of rupture), tension, compression and yield are different tests. A wood number is only meaningful with its kind attached.
- **Thermal conductivity k (W/mK).** How fast heat passes through. Low k means good insulation. Used for U-values.
- **Thermal expansion (per K or per F).** How much a part grows or shrinks with temperature. Decides joint gaps.
- **Water absorption or vapour permeability.** How much water a material takes up, and how easily vapour passes. Decides rot, mould and condensation risk. We have no confirmed numbers for this yet.
- **Friction.** Sliding resistance between surfaces. Matters for seismic sliding and for model-making grip. Not searched this session.
- **Brittleness.** Whether a material breaks suddenly or bends first. Glass and concrete are brittle; steel and wood yield more gently.

---

## 2. Building materials (typical values)

Units: density in lb/ft3 and kg/m3; E in ksi and GPa; k in W/mK; expansion in 10^-6 per K (and per F). "Not confirmed" means no value was confirmed in this session.

| Material | Density lb/ft3 | Density kg/m3 | E (ksi / GPa) | Typical strength (kind) | k W/mK | Expansion 10^-6/K (per F) | Source |
|---|---|---|---|---|---|---|---|
| Softwood, Douglas-fir (clear, 12% moisture) | 30.0 | 480 | 1,950 / 13.4 | 12,400 psi / 85.5 MPa (static bending, modulus of rupture, clear wood) | not confirmed | not confirmed | [Oklahoma State extension](https://extension.okstate.edu/fact-sheets/strength-properties-of-wood-for-practical-applications.html) (search result only) |
| Plywood (general) | not confirmed (snippet 400–600 kg/m3) | not confirmed | not confirmed (snippet 7–8.6 GPa) | not confirmed (snippet 34–43 MPa, kind unclear) | not confirmed | not confirmed | [Engineering ToolBox timber table](https://www.engineeringtoolbox.com/amp/timber-mechanical-properties-d_1789.html) (search result only) |
| Mild / structural steel (A36) | 490 | 7,850 | 29,000 / 200 | not confirmed (yield not in results) | not confirmed | 12 (6.7 per F) | [Torqyx A36 page](https://torqyx.vercel.app/en/materials/a36) (search result only) |
| Aluminium, 6061-T6 | 169 | 2,700 | 10,000 / 69 | 40 ksi / 276 MPa (yield, typical; minimum is lower) | 167 | 23 (12.8 per F) | [Proto Labs 6061 data sheet](https://www.protolabs.com/media/h54d0gnp/2026-026-cnc-material-data-sheet_aluminum-6061-t651_t6.pdf) (search result only); expansion derived from [Engineering ToolBox volumetric table](https://www.engineeringtoolbox.com/volum-expansion-coefficients-solids-d_1894.html) (search result only) |
| Normal concrete | 140–150 (not used) | not confirmed (snippet 2,240–2,400) | not confirmed (snippet 14–41 GPa) | not confirmed | not confirmed | 10 (5.6 per F) | [Engineering ToolBox concrete](https://engineeringtoolbox.com/concrete-properties-d_1223.html) (search result only) |
| Brick masonry | not confirmed (snippet 1,600–2,405 kg/m3) | not confirmed | not confirmed | not confirmed (one brick-unit snippet: 77.9 MPa, extruded solid; not masonry) | not confirmed (one patent: 0.58) | not confirmed | [Brick Industry Association TN 3A](https://gobrick.com:443/media/file/TN_3A_Brick_Masonry_Material_Properties.pdf) (search result only) |
| Glass, soda-lime float | 156 | 2,500 | 10,150 / 70 | not confirmed (glass strength depends on surface flaws) | 1.0 (range 0.9–1.1) | 9.0 (5.0 per F) | [MakeItFrom soda-lime float glass](https://www.makeitfrom.com/material-properties/Soda-Lime-Float-Glass) (search result only); [Pilkington bulletin ATS 129](https://www.pilkington.com/-/media/pilkington/site-content/usa/window-manufacturers/technical-bulletins/ats-129---properties-of-soda-lime-silica-float-glass.pdf) (search result only) |
| Gypsum board | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed (one table: 0.250 at 900 kg/m3, source not identified) | not confirmed | [Czech plasterboard study](https://ojs.cvut.cz/ojs/index.php/APP/article/view/11103) (search result only; candidate, not read) |
| Rigid insulation, XPS | not confirmed | not confirmed | not confirmed | not confirmed | 0.029 (derived from R-5 per inch) | not confirmed | [PNNL R-value table](https://basc.pnnl.gov/information/typical-r-values-and-vapor-retarder-classifications-common-insulation-materials) (search result only; conversion is ours) |
| Mineral wool (rigid board) | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed (derived range 0.036–0.048 from R-3 to R-4 per inch) | not confirmed | [PNNL R-value table](https://basc.pnnl.gov/information/typical-r-values-and-vapor-retarder-classifications-common-insulation-materials) (search result only; conversion is ours) |
| Copper sheet | 558 | 8,940 | 18,400 / 127 | not confirmed | 394 | 17.6 (9.8 per F) | [Matmatch copper grade](https://matmatch.com/materials/minfm95991-en-12165-grade-cu-etp-m) (search result only); expansion [Ansys help](https://ansyshelp.ansys.com/public/views/secured/corp/v252/en/wb_wbtec/WBtecpcbthermstructmatprop.html) (search result only) |
| EPDM membrane | 54 | 860 | not confirmed (snippet 2–10 MPa, i.e. 0.29–1.45 ksi) | not confirmed | not confirmed (0.20–0.26 across sources) | not confirmed (160–180 across sources) | [Netzsch EPDM](https://analyzing-testing.netzsch.com/en/polymers-netzsch-com/elastomers/epdm-ethylene-propylene-diene-rubber) (search result only) |

**Reading the table.** Wood is far weaker and less stiff than steel, but it is lighter and insulates better. Aluminium expands about twice as much as steel per degree. Glass has low k but is brittle.

---

## 3. Model-making materials (smaller table)

| Material | Density kg/m3 | Density lb/ft3 | E GPa | Typical strength (kind) | k W/mK | Expansion 10^-6/K | Source |
|---|---|---|---|---|---|---|---|
| Balsa | 160 (snippets 120–220) | 10.0 | not confirmed (2.0 to 6.4 across sources) | not confirmed | not confirmed | not confirmed | [Balsa technical sheet](https://cdn.shopify.com/s/files/1/1491/8842/files/Balsa_Wood_Info_and_Technical_Details_v.2.pdf) (search result only) |
| Basswood | 417 | 26.0 | 10.1 (1,460 ksi) | 60 MPa (8,700 psi) modulus of rupture, static bending | not confirmed | not confirmed | [American Hardwood basswood](https://americanhardwood.org/en/node/10) and [Advantage Lumber basswood](https://www.advantagelumber.com/species/basswood/) (search result only; sources partly disagree on E) |
| Museum / chip board | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed (not searched this session) |
| Foam core | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed | not confirmed (not searched this session) |
| Acrylic (PMMA) | 1,190 | 74.3 | 3.2 (464 ksi) | not confirmed | 0.19 | not confirmed (sources range 70 to 110) | [MIT material property database](https://www.mit.edu/%7E6.777/matprops/pmma.htm) (search result only) |
| 3-D printing PLA | 1,240 | 77.4 | not confirmed (2.3 to 16 across sources) | not confirmed | 0.13 | not confirmed | [PLA datasheet, Harvard](https://3dp.seas.harvard.edu/files/2023/01/PLAMDS.pdf) (search result only) |
| Piano wire (music wire) | 7,850 | 490 | not confirmed (190 to 207 GPa) | not confirmed (1,620 to 3,480 MPa across sources) | not confirmed | not confirmed | [Wikipedia piano wire](https://en.wikipedia.org/wiki/Piano_wire) and [MakeItFrom ASTM A228](https://makeitfrom.com/material-properties/ASTM-A228-SWP-A-K08500-Music-Wire) (search result only) |

---

## 4. Two worked examples

### Example A: thermal movement of a 10 ft aluminium piece over 100 F

- Length L = 10 ft = 120 in.
- Temperature change dT = 100 F.
- Expansion: 23 x 10^-6 per K = 23 / 1.8 = 12.8 x 10^-6 per F.
- Movement: dL = alpha x L x dT = 12.8 x 10^-6 x 120 x 100 = 0.153 in.

**Check in metric.** dT = 100 F = 55.6 K. L = 3.048 m. dL = 23 x 10^-6 x 3.048 x 55.6 = 0.00390 m = 3.90 mm = 0.153 in. Matches.

So a 10 ft aluminium piece grows about 0.15 in (about 4 mm) over a 100 F swing. A joint gap smaller than that will close or open by that amount.

### Example B: weight of a 14 x 12 x 1 in softwood board

- Volume = 14 x 12 x 1 = 168 in3 = 168 / 1,728 = 0.0972 ft3.
- Density: 480 kg/m3 = 480 / 16.018 = 29.97 lb/ft3.
- Weight = 0.0972 x 29.97 = 2.91 lb.

**Check in metric.** 14 in = 0.3556 m; 12 in = 0.3048 m; 1 in = 0.0254 m. Volume = 0.3556 x 0.3048 x 0.0254 = 0.00275 m3. Mass = 0.00275 x 480 = 1.32 kg = 1.32 x 2.205 = 2.91 lb. Matches.

Real boards vary with moisture. A green board is heavier.

---

## 5. How the app could hold it

**One JSON record per material** (`materials.json`, in this folder). Each record has: `id`, `name`, `group` (building or model), the numeric properties (null if not confirmed), a `strength_kind` label, and a `source` string saying which page and whether it was read.

**Colour names stay as they are.** Today a part has a colour name: wood, darkwood, metal, black, red, green, blue, yellow, white, glass. Add an optional `material` field to a part, holding a material `id`. Keep the colour for drawing. Rules:

1. If a part has no `material` field, use the colour's default material (for example `wood` maps to `softwood_douglas_fir`, `metal` maps to `steel_mild_a36`, `glass` maps to `glass_soda_lime`). Old models then load and behave the same.
2. Colours like black, red, green, blue, yellow and white are finishes, not materials. They never map to physics.
3. `darkwood` has no confirmed material yet. Leave it as a colour until a species is chosen.
4. A test reads the material only when it is named. Where a value is null, the test says "not confirmed" instead of guessing.

---

## 6. Tests we could offer (depend on materials)

**Test 1: Joint gap for thermal movement.**
- *Draws:* a 10 ft aluminium mullion between two supports, with a gap.
- *Program needs:* length, the material's expansion value, dT, and the gap width.
- *Sees:* movement in inches (0.15 in per 100 F for the example).
- *Does NOT prove:* that the sealant or fixings survive that movement, or the strength of the connection.

**Test 2: Self-weight and sag of a beam.**
- *Draws:* a beam or joist over a span, with a section size.
- *Program needs:* density, E, section and span.
- *Sees:* weight per foot and the sag under its own weight.
- *Does NOT prove:* bending strength, since strength is not part of this test. Also does not prove code deflection limits or live-load combinations.

**Test 3: Natural period of a wall under sideways shaking (seismic).**
- *Draws:* a wall panel as a mass on a spring (its stiffness from E and section).
- *Program needs:* density and E for the wall material, plus the geometry.
- *Sees:* a rough natural period in seconds.
- *Does NOT prove:* seismic performance. It ignores ductility, connections, and the real ground motion.

**Test 4: Wall U-value from layers.**
- *Draws:* a wall section with its layers (gypsum, insulation, brick or wood).
- *Program needs:* k and thickness of each layer.
- *Sees:* the total thermal resistance and an approximate U-value.
- *Does NOT prove:* condensation or mould risk. That needs vapour permeability, which we do not have yet.

**Test 5: Sag of a model part under its own weight.**
- *Draws:* a balsa or acrylic model member, or a piano-wire support.
- *Program needs:* density and E of the model material, plus the span.
- *Sees:* a sag estimate, so the model can be checked before cutting.
- *Does NOT prove:* that the full-size building works. Model values, especially balsa, vary widely between sources.

---

## 7. How materials are drawn (section hatches)

Sources are search-result-only; no standard document was read. The standard that governs these is ISO (not confirmed here), so a drawing legend is always the safe fallback.

- **Wood:** diagonal lines or grain lines inside the cut. Outline in medium weight; grain in light weight. Source: [Studio Matrx, material hatching](https://www.studiomatrx.org/students/drawing-fundamentals/material-hatching-patterns) (search result only).
- **Steel:** solid black fill, or dense diagonal lines. Source: same as above.
- **Concrete:** stipple or dots. Source: [McGill sectioning technique](https://www.mcgill.ca/engineeringdesign/node/638) (search result only) (not confirmed for this pattern).
- **Brick:** evenly spaced diagonal lines at 45 degrees. Source: Studio Matrx (search result only).
- **Insulation:** rigid board shows an even X or cross-hatch; batt shows wavy or scalloped lines. Source: Studio Matrx (search result only).
- **Earth or gravel:** dots with small triangles. Source: Studio Matrx (search result only).

---

## 8. Tangential ideas

1. **Material passport per part.** Store the datasheet name and date with each material, so a test result can say which number it used.
2. **"What this does not prove" label on every test.** The owner values results that say what they are not. This makes that automatic.
3. **Weight and lift check.** Sum the mass of a detail or model from the density field, for crane or handling checks on site or in the workshop.
4. **Laser-cut kerf and tolerance by material.** Acrylic, balsa and card cut differently. Helps model-making.
5. **Moisture swing for wood models.** Balsa and basswood change size with humidity. A small field for moisture range would help model tests.

---

## 9. Sources

All opened-page status is **search result only**. No page could be fetched in this session.

- [Oklahoma State extension, strength of wood](https://extension.okstate.edu/fact-sheets/strength-properties-of-wood-for-practical-applications.html): search result only
- [USDA Wood Handbook, mechanical properties chapter](https://research.fs.usda.gov/download/treesearch/62244.pdf): search result only; not read, the Douglas-fir numbers above come from the Oklahoma State sheet
- [Virginia Tech, Douglas-fir](https://dendro.cnre.vt.edu/DENDROLOGY/woodtech/pseudotsuga_menziesii.pdf): search result only
- [Engineering ToolBox, volumetric expansion of solids](https://www.engineeringtoolbox.com/volum-expansion-coefficients-solids-d_1894.html): search result only; host did not resolve for fetching
- [Engineering ToolBox, concrete properties](https://engineeringtoolbox.com/concrete-properties-d_1223.html): search result only
- [Engineering ToolBox, timber mechanical properties](https://www.engineeringtoolbox.com/amp/timber-mechanical-properties-d_1789.html): search result only
- [Engineering ToolBox, Young's modulus](https://www.engineeringtoolbox.com/young-modulus-d_417.html): search result only; not read
- [Torqyx, A36](https://torqyx.vercel.app/en/materials/a36): search result only
- [MakeItFrom, A36](https://www.makeitfrom.com/material-properties/ASTM-A36-SS400-S275-Structural-Carbon-Steel): search result only
- [Proto Labs, 6061-T6 data sheet](https://www.protolabs.com/media/h54d0gnp/2026-026-cnc-material-data-sheet_aluminum-6061-t651_t6.pdf): search result only
- [Wikipedia, 6061 aluminium alloy](https://en.wikipedia.org/wiki/6061_aluminium_alloy): search result only; not read
- [MakeItFrom, soda-lime float glass](https://www.makeitfrom.com/material-properties/Soda-Lime-Float-Glass): search result only
- [Pilkington, ATS 129](https://www.pilkington.com/-/media/pilkington/site-content/usa/window-manufacturers/technical-bulletins/ats-129---properties-of-soda-lime-silica-float-glass.pdf): search result only
- [Brick Industry Association, TN 3A](https://gobrick.com:443/media/file/TN_3A_Brick_Masonry_Material_Properties.pdf): search result only
- [PNNL, typical R-values](https://basc.pnnl.gov/information/typical-r-values-and-vapor-retarder-classifications-common-insulation-materials): search result only
- [Matmatch, copper](https://matmatch.com/materials/minfm95991-en-12165-grade-cu-etp-m): search result only
- [Ansys help, thermal properties](https://ansyshelp.ansys.com/public/views/secured/corp/v252/en/wb_wbtec/WBtecpcbthermstructmatprop.html): search result only
- [Netzsch, EPDM](https://analyzing-testing.netzsch.com/en/polymers-netzsch-com/elastomers/epdm-ethylene-propylene-diene-rubber): search result only
- [Balsa technical sheet](https://cdn.shopify.com/s/files/1/1491/8842/files/Balsa_Wood_Info_and_Technical_Details_v.2.pdf): search result only
- [American Hardwood, basswood](https://americanhardwood.org/en/node/10): search result only
- [Advantage Lumber, basswood](https://www.advantagelumber.com/species/basswood/): search result only
- [MIT material property database, PMMA](https://www.mit.edu/%7E6.777/matprops/pmma.htm): search result only
- [Harvard PLA data sheet](https://3dp.seas.harvard.edu/files/2023/01/PLAMDS.pdf): search result only
- [Wikipedia, piano wire](https://en.wikipedia.org/wiki/Piano_wire): search result only; not read
- [MakeItFrom, ASTM A228](https://makeitfrom.com/material-properties/ASTM-A228-SWP-A-K08500-Music-Wire): search result only
- [Czech study, lightweight gypsum plasterboard](https://ojs.cvut.cz/ojs/index.php/APP/article/view/11103): search result only; candidate only
- [Studio Matrx, material hatching patterns](https://www.studiomatrx.org/students/drawing-fundamentals/material-hatching-patterns): search result only
- [McGill, sectioning technique](https://www.mcgill.ca/engineeringdesign/node/638): search result only

---

## Not confirmed (summary)

- Plywood density, E and strength (only search snippet ranges, units unclear).
- Steel yield strength and steel conductivity.
- Concrete density, E, strength and conductivity (only ranges).
- Brick density, E, strength for masonry, conductivity (one patent), and expansion.
- Glass strength (depends on flaws; not confirmed).
- Gypsum board: all values.
- XPS and mineral wool density and E; mineral wool conductivity (range only).
- Copper strength and E range spread (127 GPa used; sources range 120–132).
- EPDM E, conductivity and expansion (sources conflict).
- Douglas-fir conductivity and expansion; wood expansion is direction-dependent (along grain versus across grain).
- Balsa, basswood, PLA and piano-wire strength and E ranges (sources conflict).
- Museum board and foam core: not searched.
- Water absorption, vapour permeability and friction: not searched.
