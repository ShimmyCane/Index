# Water in architectural section details

Scope: how water gets into a wall at sills, parapets, roof edges, wall bases and copings, and how a drawn section could test it.

Access note: during this research the fetch tool could not reach buildingscience.com, wbdg.org, basc.pnnl.gov, branz.co.nz, buildingenclosureonline.com or en.wikipedia.org. Those sources are marked "search result only" below. Numbers marked "not confirmed" could not be checked.

## 1. How water gets into a wall

Five forces move water. Each one has a drawn feature that stops it.

| Force | What it does | Drawn fix |
|---|---|---|
| Gravity | Water runs down and collects at ledges and low points | Slope the ledge outward; drip edge |
| Momentum (wind-driven rain) | Gusts push water sideways and up into joints | Overhang or deep reveal; cladding that sheds water |
| Surface tension | Water clings to an underside and runs back toward the wall | Hemmed drip edge that breaks the film |
| Capillary action | Water is pulled into narrow gaps | Capillary break: a gap wider than the rise zone (see section 2) |
| Air pressure difference | Air carries water through openings | Pressure-equalised cavity; sealed air barrier |

Gravity, momentum and air pressure are general physics. Surface tension and capillarity are general physics too. The drawn fixes in the table are common practice, not a sourced list.

**Common framework.** Building scientists describe rain control with three Ds: deflection, drainage and drying. Building Science Corporation's Digest 013 uses this framing and treats drainage to include walls that store water. Some sources add a fourth D, durability: materials must stand up to periodic wetting for their service life. The 4 Ds (Deflection, Drainage, Drying, Durability) appear in a durable-wood paper by Hazleden and Morris, as reported in a WBDG search snippet. (BSC Digest 013: search result only. WBDG: search result only. The Hazleden and Morris paper URL was not retrieved.)

Drawn features that map onto the 4 Ds:
- **Deflection:** overhangs, sill caps, coping with a drip.
- **Drainage:** sloped sill pan, back dam, end dams, weep outlets.
- **Drying:** a ventilated gap behind cladding, a rainscreen, cavity connected to the outside.
- **Durability:** material choice and flashing that survives the service life.

## 2. Design numbers

- **Capillary break gap.** BSC Digest 013 says the drainage gap should be about 1/4 in (6 mm) to act as a capillary break. (Search result only. BSC page not fetched.)
- **Drip edge.** PNNL's Building America guidance says flashing needs a drip edge that directs water off the drainage plane and away from the bottom of the wall. The projection is not confirmed.
- **Sill slope.** A sloped sill pan gives water a path outward. A GBA contributor suggests sloping the last 1.5 to 2 in of the sill may be enough. (Search result only.) A minimum slope value is not confirmed.
- **Flashing upturn and lap.** Not confirmed. Look at the window or flashing manufacturer's details and ASTM E2112 (cited in the Bateman paper, search result only).
- **Parapet flashing height.** Not confirmed.
- **Low-slope roof minimum.** Code minimum is 1/4 in per foot (1/4:12) for new work under the IBC 2018, as reported by Building Enclosure Online (search result only). NRCA's own standard is performance-based: the roof should drain within 48 hours after rain, and deck deflection counts. A Virginia Tech study cited in a search result found 1/4 in per foot can go negative near a bearing point on a deflecting 2x10 frame, and suggested 3/8 to 1/2 in per foot. (Search result only.)

### Capillary rise: formula and worked example

Ideal capillary rise in a narrow gap (parallel plates, clean water, full wetting):

h = 2 γ cos θ / (ρ g d)

- h = rise (m)
- γ = surface tension of water, about 0.0728 N/m at 20 °C (general physics value, not sourced here)
- θ = contact angle; assume 0 for a clean wetting surface, so cos θ = 1
- ρ = water density, 998 kg/m³ at 20 °C
- g = 9.81 m/s²
- d = gap width (m)

The Jurin tube form uses radius r in place of d. The search snippet gives h = 2γcosθ/(ρgr) (arXiv 2604.22231, search result only).

**Example: 1 mm gap.**
- Denominator: 998 × 9.81 = 9 790.4; × 0.001 = 9.790
- Numerator: 2 × 0.0728 × 1 = 0.1456
- h = 0.1456 / 9.790 = 0.01487 m, about **15 mm**.

**Check at 1/4 in (6.35 mm).**
- Denominator: 9 790.4 × 0.00635 = 62.16
- h = 0.1456 / 62.16 = 0.00234 m, about **2.3 mm**.

So a 6 mm gap lifts water only about 2 mm in this ideal case. The 1/4 in rule is a rule of thumb. Dirt, rough surfaces and a poor contact angle can change the result, so treat the arithmetic as a check, not a design value.

## 3. Vapour and temperature

Condensation starts where a surface, or the air touching it, reaches the dew point. Inside a wall, that means the temperature at some layer falls below the dew point of the air moving through it. (Building America and NIH bulletin, search result only.)

Two checks:
1. **Temperature profile.** Steady-state temperature drops across each layer in proportion to its R-value.
2. **Dew point.** Compare the profile with the dew point. Simple profiles ignore air leakage and can be far off.

Remedies named in sources: raise the vapour resistance on the warm side, or raise the temperature of the cold surface through more insulation or less thermal bridging. (Search result only.)

### Worked example (illustrative assumptions, not sourced)

Inside 21 °C, 40 % RH. Outside -10 °C. Layers in SI R-values (m²K/W):
inside film 0.12; gypsum 0.06; insulation 2.5; sheathing 0.2; outside film 0.04.

- Total R = 0.12 + 0.06 + 2.5 + 0.2 + 0.04 = **2.92**
- Temperature drop = 21 − (−10) = 31 K
- Heat flux q = 31 / 2.92 = 10.62 W/m²
- Gypsum inner face: 21 − 0.12 × 10.62 = 19.73 °C
- Insulation inner face: 19.73 − 0.06 × 10.62 = 19.09 °C
- Insulation outer face: 19.09 − 2.5 × 10.62 = −7.46 °C
- Sheathing outer face: −7.46 − 0.2 × 10.62 = −9.58 °C
- Outside film: −9.58 − 0.04 × 10.62 = −10.01 °C (check: matches −10)

Dew point of 21 °C, 40 % RH, by the Magnus approximation:
- γ = ln(0.40) + 17.62 × 21 / (243.12 + 21) = −0.916 + 1.401 = 0.485
- Td = 243.12 × 0.485 / (17.62 − 0.485) = 6.9 °C

The profile falls through 6.9 °C inside the insulation. The fraction of the insulation layer that sits warmer than the dew point is (19.09 − 6.9) / (19.09 + 7.46) = 12.19 / 26.55 = 0.46. So the dew point plane sits about 46 % through the insulation, roughly 0.46 × 2.5 = 1.15 m²K/W into that layer (about 1.33 m²K/W from the inside air). Any vapour that reaches that plane can condense. A vapour control layer on the warm side is the usual fix. This is a first pass only. A real check uses vapour pressures per layer (Glaser method or hygrothermal software).

## 4. Computing this in a browser

**(a) Rule checks on the drawn geometry.** Find ledges that slope inward, missing drips, laps that face the wrong way, and gaps wider or narrower than set limits. Fast, cheap, and explainable. It cannot show flow.

**(b) Droplet or particle tracer along drawn lines.** Drop particles at the top, let them follow gravity and the drawn slopes, and stop them at a drip, a dam or a gap. Good for showing where water goes. It cannot model surface tension, capillary pull or wind, unless added by hand.

**(c) Real fluid simulation.**
- **SPH (smoothed particle hydrodynamics):** particles carry the fluid. Handles splashing and free surfaces. Cost grows with particle count. Search results describe OpenMP parallel SPH shallow-water work (search result only).
- **Lattice Boltzmann (LBM):** fixed grid, local rules. Parallel-friendly; cost rises with resolution, and steeply as relaxation time falls (LBM-DEM study, search result only).
- **Shallow water:** solves depth over a plane. Cheap, good for ponding and flow on a roof. Cannot model thin films on vertical faces or water inside a joint.

Not one of these says whether a wall will leak in a storm. They show flow and ponding in simple geometry. Material porosity, cracks, joint quality and workmanship are outside the model.

## 5. Tests we could offer

1. **Sill drip test.** Draw a window sill with a slope. Test: water placed on the sill should run outward, not inward. Need: the slope value, the drip position, and the pan end dams. Would see: particles that reach the wall line are a fail. Does not prove: the window is watertight at the joints.
2. **Drip edge test.** Draw a cladding bottom with and without a drip. Need: the surface, the drip lip, the drainage plane. Would see: whether the water film turns back to the wall. Does not prove: surface tension in real use, or dirt that breaks the drip.
3. **Capillary gap test.** Draw a gap at a cladding base. Need: gap width, material, contact angle assumption. Would see: the calculated rise against the gap. Does not prove: the gap stays clean for the life of the building.
4. **Parapet and coping test.** Draw a coping with a slope and a flashing upturn. Need: slope, flashing height, cap joint. Would see: where water sits and whether it reaches the upturn. Does not prove: ponding under deflection; that needs structure.
5. **Low-slope roof drain test.** Draw a roof section with a slope and a drain. Need: slope per foot, deck deflection value. Would see: standing water depth and whether it drains. Does not prove: the drain clears in storms.
6. **Dew point check.** Draw a wall layer stack with R-values and a vapour layer. Need: indoor and outdoor conditions, R per layer. Would see: where the dew point falls. Does not prove: vapour movement over time (needs a hygrothermal model).

## 6. Tangential ideas

- A "drip checker" that highlights every horizontal face without a drip.
- Show the calculated capillary rise as a bar next to each gap as the user drags it.
- Let the user pick a climate to change the dew point and temperature profile.
- Show a "where does the water go" arrow map across a whole sheet, not just one detail.
- Tie the rule checks to a short list of code and standard references the user can open.

## 7. Sources

Status key: **read** = page opened. **search result only** = seen in search snippet only.

1. https://buildingscience.com/sites/default/files/migrate/pdf/BSD-013_Rain%20Control%20Bldgs_rev2011.pdf - BSC Digest 013 on rain control, 3 Ds, 1/4 in capillary break. **search result only** (BSC page https://www.buildingscience.com/documents/digests/bsd-013-rain-control-in-buildings failed to resolve on fetch)
2. https://www.branz.co.nz/design-build/articles/the-4ds-principles - 4 Ds summary. **search result only** (fetch failed)
3. https://wbdg.org/node/287 - WBDG water penetration page; sill and flashing context. **search result only** (fetch failed)
4. https://basc.pnnl.gov/resource-guides/flashing-bottom-exterior-walls - drip edge on flashing. **search result only** (fetch failed)
5. https://www1.eere.energy.gov/buildings/publications/pdfs/building_america/water_management_residential.pdf - Building America water management. **search result only**
6. https://www.iccsafe.org/wp-content/uploads/proclamations/TN04-Rain-and-Groundwater-Management_pdf.pdf - ICC definition of capillary break. **search result only**
7. https://en.wikipedia.org/wiki/Jurin%27s_law - capillary rise law. **search result only** (fetch failed; a mirror snippet was used)
8. https://arxiv.org/pdf/2604.22231 - Jurin formula with radius. **search result only**
9. https://www.professionalroofing.net/Articles/Roof-slope-guidelines--08-01-2018/4284 - NRCA positive drainage, 48 hours, code 1/4:12. **search result only**
10. https://buildingenclosureonline.com/articles/87585-roofing-codes-slope - IBC 2018 slope wording. **search result only** (fetch failed)
11. https://greenbuildingadvisor.com/article/managing-water-at-the-windowsill - sill pan, back dam, slope of last 1.5 to 2 in. **search result only**
12. https://iibec.org/wp-content/uploads/2014.09-Bateman.pdf - end dams, sill pan, ASTM E2112 reference. **search result only**
13. https://basc.pnnl.gov/resource-guides/condensation-control-walls-cold-weather - cold-weather wall condensation. **search result only** (fetch failed)
14. https://orf.od.nih.gov/TechnicalResources/Documents/Technical%20Bulletins/18TB/Condensation%20in%20Exterior%20Walls%20June%202018-%20Technical%20Bulletin%20_508.pdf - condensation remedies. **search result only**
15. https://hyperion.ornl.gov/pub/bsa/VaporOpenWalls.pdf - vapour permeance and retarders. **search result only**
16. https://www.scitepress.org/Papers/2013/42113/42113.pdf - LBM shallow water on CUDA. **search result only**
17. https://arxiv.org/pdf/1809.07008 - LBM cost rises with resolution. **search result only**
18. https://arxiv.org/pdf/2008.01326 - SPH with adaptive resolution, CPU time example. **search result only**

**Not confirmed:** drip projection size; minimum sill slope value; flashing upturn and lap heights; parapet flashing height; pressure-equalised cavity numbers; Glaser method values; the Hazleden and Morris paper URL; material R-values in the worked example (these are assumptions, not facts).
