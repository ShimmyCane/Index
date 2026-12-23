# Wind: notes for testing drawings

Plain notes for a working architect. Numbers are tied to a source link.

**Source status in this session:** the web fetch tool could not reach any site (DNS failed for wikipedia, dlubal, codeberg, usgs, nist). So every source below is marked **search result only**: the facts come from search snippets, not from an opened page. Check the page before relying on a number.

## 1. What wind does

Wind pushes on a building face where the air hits it. Where the air runs past an edge or around a corner, it tears away and the pressure drops. That drop is suction, and suction pulls outward. Roof edges and corners see the largest suction, because the air separates and swirls there ([BSESC, search result only](https://bsesc.energy.gov/energy-basics/roof-edges-high-wind-zones)).

Effects to picture on a drawing:

- **Uplift.** Suction lifts roof covers and edge metal. Corners are worst, then edges, then the field of the roof ([FEMA P-2181 fact sheet, search result only](https://www.fema.gov/sites/default/files/documents/fema_p-2181-fact-sheet-3-3-2-roof-systems-low-slope-roofs.pdf)).
- **Overturning.** The push acts high on the building, so it tries to tip the building over its base edge.
- **Sliding.** The sideways push must go to the ground through friction, shear walls or bracing.
- **Vortex shedding.** Air leaves a slender body in alternating swirls. If the swirl rate meets the building's sway rate, the sway can grow ([Wikipedia, search result only](https://en.wikipedia.org/wiki/Vortex_shedding)).
- **Comfort.** Gaps between towers speed the air up at ground level. Comfort is about people, not strength.

### Velocity pressure

Formula (ASCE 7-16, Eq. 26.10-1, as quoted in search results):

q = 0.00256 × Kz × Kzt × Kd × V²

- q: velocity pressure, lb/ft²
- V: basic wind speed, mph
- Kz: height and exposure factor
- Kzt: hill or cliff factor
- Kd: wind direction factor (its place in the formula changes by edition; the sources say ASCE 7-16 moved it out of this equation and ASCE 7-22 changed it again)

Source: [Dlubal formula page, search result only](https://dlubal.com/en/support-and-learning/support/formulas/001688); [ASCE branch slides, search result only](https://branches.asce.org/northeasttexas/sites/branches.asce.org.northeasttexas/files/ASCE7-16_PPT_2021.pdf).

**Where 0.00256 comes from (double check).** Wind pressure is half the air density times speed squared. Air density is 0.002378 slug/ft³ and 1 mph is 1.4667 ft/s. So 0.5 × 0.002378 × (1.4667)² = 0.5 × 0.002378 × 2.1511 = 0.002558, which rounds to 0.00256. The units work: slug/ft³ × ft²/s² = lb/ft².

**One worked example.** Inputs from a search snippet (a STAAD.Pro help example, [search result only](https://docs.bentley.com/LiveContent/web/STAAD.Pro%20Help-v21/en/GUID-8BE5AE09-2642-4581-AAD6-364345FF494C.html)): height 30 ft, Kz = 0.701, Kzt = 1.0, Kd = 0.85, V = 108 mph.

1. V² = 108 × 108 = 11,664
2. 0.00256 × 0.701 = 0.00179456
3. × 1.0 (Kzt) = 0.00179456
4. × 0.85 (Kd) = 0.00152538
5. × 11,664 = 17.79 lb/ft²

Double check: 17.79 / 11,664 = 0.001525, which matches step 4. The snippet's table shows 17.78. The 0.01 gap is rounding in the inputs. This is a worked sum, not a code check. Kz and Kd must come from the code tables.

### The ASCE 7 idea, simply

- **Exposure:** how rough the ground is upwind. Rough ground slows the air more.
- **Height:** wind speeds up with height, so Kz grows.
- **Gust:** short gusts push harder than the average. The code adds a gust factor.
- **Zones:** roofs and walls are split into zones. Corners and edges get higher coefficients.

This is a picture of the method, not a way to pass a check. A real check needs the current edition, the current wind-speed map and an engineer.

## 2. How it could run in a browser

Four options, from simplest to richest:

**A. Pressure coefficients on flat faces.** Each face gets a q value and a coefficient from a small table. It runs at once in plain JavaScript. It shows zones and numbers, not flow. This is the best first step.

**B. Potential-flow or vortex-particle sketch on a section outline.** Particles or a simple flow field go round the outline. It runs in real time in plain JavaScript. It misses the separation that drives edge suction, so treat it as a picture, not a number. (Judgment, not sourced.)

**C. Two-dimensional lattice-Boltzmann (LBM) on a plan or section.** Each grid cell passes "particles" in nine directions (D2Q9). The best match found is CFDSolve, a small JavaScript CFD solver. It uses D2Q9 and WebGL 2.0 for drawing, but the physics runs on the CPU ([Codeberg, search result only](https://codeberg.org/nabilkd/CFDSolve)). Its MIT licence is **not confirmed**: the search showed an "Add MIT License" commit, but I could not open the LICENSE file. A second repo, [rafaelanderka/lattice-boltzmann-simulator](https://github.com/rafaelanderka/lattice-boltzmann-simulator), is also a WebGL2 LBM. Its licence is **not confirmed**.

**D. WebGL fluid picture.** Pavel Dobryakov's real-time WebGL fluid simulation runs on the GPU. It solves a fluid-style equation, not LBM, and is meant as a visual. Forks say MIT. The original repo's licence is **not confirmed** here ([search result only](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation)).

Plan: start with A, add B for a plan or section, and use C or D only as a picture of flow. Grid sizes in a browser will be small. Speed was not tested here.

## 3. Tests we could offer

Each test lists what the owner draws, what the program needs, what they see, and what it does not prove.

**Test 1. Roof edge suction.**
- Draws: a low-slope roof plan with a parapet and a corner.
- Program needs: roof height, wind speed, exposure, and the zone map.
- Sees: corner and edge zones shaded darker, with a larger upward arrow.
- Does not prove: a code pressure, a fastener size, or a roof cover rating.

**Test 2. Tower overturning.**
- Draws: a tall, narrow section with its foundation.
- Program needs: height, width, wind speed, and the foundation width.
- Sees: the overturning moment at the base and a ratio of restoring to tipping moment.
- Does not prove: stability to code, soil bearing, or the foundation design.

**Test 3. Gap between towers.**
- Draws: a plan of a courtyard between two tall blocks.
- Program needs: wind direction and the block heights.
- Sees: a highlighted gap where the air speeds up.
- Does not prove: a comfort criterion. Comfort needs a wind-tunnel or validated CFD check.

**Test 4. Canopy in wind.**
- Draws: an elevation of a canopy or porch roof.
- Program needs: the canopy angle and height.
- Sees: net pressure on the top face and the underside, shown as arrows.
- Does not prove: the canopy fixing or the load path.

**Test 5. Vortex lock-in on a mast.**
- Draws: a slender mast section with its diameter and natural frequency.
- Program needs: wind speed, diameter, and natural frequency.
- Sees: the shedding frequency and a warning when it is near the natural frequency.
- Does not prove: the amplitude of sway or the fatigue life. Check: a Strouhal number of about 0.2 ([Wikipedia, search result only](https://en.wikipedia.org/wiki/Vortex_shedding)) gives f = 0.2 × 20 m/s / 0.5 m = 8 Hz. The 0.2 value holds for round bodies; other shapes vary, roughly 0.1 to 0.3 (same source).

## 4. Tangential ideas

1. **Wind rose on the sheet.** Show a local wind rose beside the plan to set orientation. Needs a licensed data source first.
2. **Cross-ventilation section.** A section that shows where air enters and leaves, with the pressure differences as arrows.
3. **Canopy and eave lab.** Small pieces of paper lifted by a fan in the browser, to show suction at an edge. A picture for clients, not a test.

## 5. Sources

- BSESC, roof edges in high wind zones, [link](https://bsesc.energy.gov/energy-basics/roof-edges-high-wind-zones). Search result only.
- FEMA P-2181, fact sheet 3.3.2 (low-slope roofs), [link](https://www.fema.gov/sites/default/files/documents/fema_p-2181-fact-sheet-3-3-2-roof-systems-low-slope-roofs.pdf). Search result only.
- Dlubal, velocity pressure formula (ASCE 7-16), [link](https://dlubal.com/en/support-and-learning/support/formulas/001688). Search result only.
- ASCE 7-16 training slides (Northeast Texas branch), [link](https://branches.asce.org/northeasttexas/sites/branches.asce.org.northeasttexas/files/ASCE7-16_PPT_2021.pdf). Search result only.
- STAAD.Pro help, ASCE 7-16 wind example, [link](https://docs.bentley.com/LiveContent/web/STAAD.Pro%20Help-v21/en/GUID-8BE5AE09-2642-4581-AAD6-364345FF494C.html). Search result only.
- Wikipedia, vortex shedding, [link](https://en.wikipedia.org/wiki/Vortex_shedding). Search result only.
- CFDSolve, [link](https://codeberg.org/nabilkd/CFDSolve). Search result only. Licence not confirmed.
- rafaelanderka/lattice-boltzmann-simulator, [link](https://github.com/rafaelanderka/lattice-boltzmann-simulator). Search result only. Licence not confirmed.
- PavelDoGreat/WebGL-Fluid-Simulation, [link](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation). Search result only. Licence not confirmed.

**Not confirmed:** the current ASCE 7 edition's Kd placement; the zone pressure values; the CFDSolve and fluid-sim licences; the comfort criteria; the exposure category names.
