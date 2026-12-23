# Seismic: notes for testing drawings

Plain notes for a working architect. Numbers are tied to a source link.

**Source status in this session:** the web fetch tool could not reach any site (DNS failed for wikipedia, usgs, nist and others). So every source below is marked **search result only**: the facts come from search snippets, not from an opened page. Check the page before relying on a number.

## 1. What an earthquake does

The ground moves. The building's mass wants to stay where it is, so the building lags behind the ground and then gets pushed. The ground's push is carried up through the stiff parts of the building. Three properties matter:

- **Mass.** Heavier floors mean more force. Force = mass × acceleration.
- **Stiffness.** Stiffer frames move less, but attract more force.
- **Damping.** Energy lost in joints, cracks and contents slows the swing.

**Natural period.** The time one full sway takes. Stiff, short buildings have short periods. Tall, flexible buildings have long periods.

**Rule of thumb.** T ≈ 0.1 × N, with T in seconds and N the number of storeys. It comes from an empirical equation attributed to SEAOC. It is for preliminary design and applies mainly to moment-frame buildings ([NZSEE Bulletin, search result only](https://bulletin.nzsee.org.nz/article/view/107/95); a second source calls it rough, [Delhi DDMA tip, search result only](https://ddma.delhi.gov.in/sites/default/files/ddma/EQT/eqtip10.pdf)).

**Approximate formula (US).** Ta = Ct × hn^x, with hn in feet. For steel moment frames, Ct = 0.028 and x = 0.8. For concrete moment frames, Ct = 0.016 and x = 0.90 ([RAM help, search result only](https://docs.bentley.com/LiveContent/web/RAM%20Structural%20System%20Help-v4/en/GUID-7C0568C6-D473-4EF0-B1A3-25C2CC31A10B.html); table copy at [KENKEN, search result only](https://iisee.kenken.go.jp/net/seismic_design_code/usa/table5_usa.html)). The upper limit Cu × Ta is **not confirmed**: one source uses 1.4 and another 1.7, so check the edition and the site's SD1.

**Resonance.** If the ground's dominant period is close to the building's period, the swing grows. This is general physics; no source was opened for it.

**Base shear, V = Cs × W.** The total sideways force at the base is a seismic coefficient Cs times the seismic weight W. The formula is standard, but **not confirmed** by a source page in this session.

**Storey drift.** The sideways movement between two floors, divided by the storey height. A drift ratio is the number a code checks.

**Other ideas to show.**
- **Soft storey.** A storey that is less stiff than the one above. Deformation gathers there and loads the connections above ([FEMA 454 chapter copy, search result only](https://www.scribd.com/document/379243185/fema454-chapter5-pdf)).
- **Weak storey.** A storey with less strength. FEMA separates it from the soft storey case ([same source](https://www.scribd.com/document/379243185/fema454-chapter5-pdf)).
- **Torsion, bracing, shear walls, moment frames.** Torsion is the twist that happens when the mass centre and the stiffness centre are apart. The search gave little on bracing, shear walls and moment frames. Not confirmed beyond the definitions above.
- **Base isolation.** Flexible bearings decouple the building from the ground and lengthen its period, which cuts the force ([review, search result only](https://link.springer.com/article/10.1007/s42452-025-07469-1)).
- **Tuned mass damper.** A heavy mass tuned to the building's period, which absorbs energy. The same review lists it with fluid and friction dampers. FEMA 274 notes it also helps with small quakes and wind ([search result only, source link not confirmed](https://burbankca.gov/documents/d/community-development/fema-p-807-1-2023-)).

## 2. Worked examples

### Example A. Three-storey frame, ASCE approximate period

Inputs: 3 storeys, 13 ft each, steel moment frame (Ct = 0.028, x = 0.8).

1. hn = 3 × 13 = 39 ft
2. ln(39) = 3.6636
3. × 0.8 = 2.9309
4. e^2.9309 = 18.74, so 39^0.8 ≈ 18.74
5. Ta = 0.028 × 18.74 = 0.525 s, about 0.52 s

**Double check.** 39^0.2 = e^(3.6636 × 0.2) = e^0.7327 = 2.081. Then 39 / 2.081 = 18.74. Same answer.

**Compare with the rule of thumb.** 0.1 × 3 = 0.3 s. The code formula gives about 0.52 s, so the rule of thumb is far lower here. Use the code formula for a real check.

### Example B. Mass on a spring

Inputs: m = 1,000 kg, k = 400,000 N/m (a made-up spring).

1. ω = √(k/m) = √(400,000 / 1,000) = √400 = 20 rad/s
2. T = 2π / ω = 6.283 / 20 = 0.314 s
3. f = 1 / T = 3.18 Hz

**Double check.** 20 rad/s × 0.314 s = 6.28 rad, which is 2π. Good. This is standard physics, no source opened.

## 3. How it could run in a browser

**Lumped-mass "lollipop" model.** Each floor is one mass, linked to the next by a spring and a damper. Step it forward in time with a method such as semi-implicit Euler or Newmark. This runs in plain JavaScript and is the best first step.

- **Semi-implicit Euler.** Update the velocity first, then the position. It keeps energy well for springs ([McMaster paper, search result only](https://www.cas.mcmaster.ca/~qiao/publications/MQ09.pdf)). For an undamped spring, stability needs h × ω0 ≤ 2, where h is the time step ([same](https://www.cas.mcmaster.ca/~qiao/publications/MQ09.pdf)). With the Example B spring, ω0 = 20 rad/s, so h must be at most 0.1 s. A step of 0.01 s is safe.
- **Newmark-beta.** Pick β = 1/4 and γ = 1/2 for average acceleration. With γ at least 1/2 and β at least a quarter of (γ + 1/2)², the method is unconditionally stable. Setting β = 0 gives an explicit scheme ([Wikipedia, search result only](https://en.wikipedia.org/wiki/Newmark-beta_method); [Duke notes, search result only](https://people.duke.edu/%7Ehpgavin/StructuralDynamics/NumericalIntegration.pdf)).

**2-D frame.** A frame with beams and columns. More work, but it lets the owner move a wall or add bracing and watch the drift change. Not sourced further here.

**Rigid-body shake table.** A block on a moving floor, showing sliding and tipping. Good for a child-friendly picture.

**Ground motion records.** Real records would make the test honest, but licensing is the blocker.
- **USGS strong-motion archive (NSMP).** It says it holds the North American and Hawaiian records from ground-level instruments ([NSMP, search result only](https://escweb.wr.usgs.gov/nsmp-data/data.html)). Its terms of use were **not confirmed**.
- **CESMD.** Bulk downloads are limited to the requester's own use and not redistribution. Attribution is required ([CESMD policy, search result only](https://strongmotioncenter.org/NCESMD/reports/CESMD_DataPolicy.htm)). Redistribution in a public repo is **not confirmed**. Ask the data centre first (contact on its policy page).
- **PEER NGA-West2.** Needs a login with a university or corporate email. Records are unscaled and as recorded. Citation: Ancheta et al., PEER Report 2013/03 ([PEER, search result only](https://apps.peer.berkeley.edu/products/strong_ground_motion_db.html)). Licence **not confirmed**.

**Recommendation.** Do not bundle any record. Use a made-up input (a sine pulse or a sweep) in the repo. Let the owner download a real record on their own and load it locally. Public-domain status of current USGS downloads was **not confirmed**.

## 4. Tests we could offer

**Test 1. Storey count and period.**
- Draws: a side elevation with N storeys.
- Program needs: storey height and frame type.
- Sees: the period from the code formula, and a bar showing it against the rule of thumb.
- Does not prove: code compliance or the real mass and stiffness.

**Test 2. Soft ground floor.**
- Draws: an elevation with an open ground floor and solid floors above.
- Program needs: column and wall stiffness per storey.
- Sees: drift concentrated at ground level.
- Does not prove: the code irregularity limit. Check the governing code.

**Test 3. Shear wall placement and twist.**
- Draws: a floor plan with walls and the floor mass.
- Program needs: wall positions and lengths, floor mass.
- Sees: the mass centre and stiffness centre, and a twist when they are apart.
- Does not prove: wall design, or the holdowns.

**Test 4. Base isolation on or off.**
- Draws: a section with a thin bearing layer at the foundation.
- Program needs: bearing stiffness.
- Sees: the period rising and the base force falling.
- Does not prove: the bearing design, the gap at the moat, or the ground motion for the site.

**Test 5. Tuned mass on the roof.**
- Draws: a roof-level mass with its spring and damper.
- Program needs: the mass ratio and its tuning.
- Sees: lower roof drift when the mass is tuned.
- Does not prove: the real device, its stroke, or its cost.

## 5. Tangential ideas

1. **Weight takeoff from the drawing.** Floor areas times a load per m² gives W, the seismic weight. Teaches why heavy floors draw more force.
2. **Mass-on-spring toy on the sheet.** A pendulum or spring drawn on the vellum, swung by hand, that shows the period without any code.
3. **Response picture from a made-up pulse.** Show how a short and a long pulse hit a short and a tall building. Plain and safe.

## 6. Sources

All "search result only" unless noted.

- NZSEE Bulletin, period rule of thumb, [link](https://bulletin.nzsee.org.nz/article/view/107/95)
- Delhi DDMA earthquake tip, [link](https://ddma.delhi.gov.in/sites/default/files/ddma/EQT/eqtip10.pdf)
- RAM Structural System help, approximate period, [link](https://docs.bentley.com/LiveContent/web/RAM%20Structural%20System%20Help-v4/en/GUID-7C0568C6-D473-4EF0-B1A3-25C2CC31A10B.html)
- KENKEN, US seismic code table 5 copy, [link](https://iisee.kenken.go.jp/net/seismic_design_code/usa/table5_usa.html)
- FEMA 454 chapter 5 copy (Scribd), [link](https://www.scribd.com/document/379243185/fema454-chapter5-pdf)
- Springer review on base isolation and dampers, [link](https://link.springer.com/article/10.1007/s42452-025-07469-1)
- FEMA P-807-1 copy (Burbank site), [link](https://burbankca.gov/documents/d/community-development/fema-p-807-1-2023-)
- Wikipedia, Newmark-beta method, [link](https://en.wikipedia.org/wiki/Newmark-beta_method)
- Duke CEE 541 notes, numerical integration, [link](https://people.duke.edu/%7Ehpgavin/StructuralDynamics/NumericalIntegration.pdf)
- McMaster paper on mass-spring integrators, [link](https://www.cas.mcmaster.ca/~qiao/publications/MQ09.pdf)
- USGS NSMP strong-motion data page, [link](https://escweb.wr.usgs.gov/nsmp-data/data.html)
- CESMD data policy, [link](https://strongmotioncenter.org/NCESMD/reports/CESMD_DataPolicy.htm)
- PEER ground motion database, [link](https://apps.peer.berkeley.edu/products/strong_ground_motion_db.html)

**Not confirmed:** the upper-limit coefficient Cu; the base shear formula's source page; the moment frame and shear wall details; the ground motion licence and public-domain status; the redistribution rights for CESMD and PEER records; the FEMA 274 wording.
