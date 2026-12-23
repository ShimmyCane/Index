# Model-making materials: density and stiffness for the sag calculator

Status: draft, search-based. Values are typical, not design values.

**How checked.** Every page was seen as a search snippet only. Fetches to the Engineering ToolBox and MakeItFrom hosts failed (host does not resolve from this session), so "how seen" is "search result only" for all rows. Ranges that two independent sources agree on are marked "two sources". Anything from one source is marked "one source".

**Units.** E in GPa. 1 GPa = 145.04 ksi. 1 ksi = 6.895 MPa. Density in kg/m3 (1 g/cm3 = 1000 kg/m3; 1 lb/ft3 = 16.018 kg/m3).

**Basis.** Each E is labelled: along grain (AG), bending (B) or tension (T). Where the source does not say, it is marked "not stated".

## Table

| # | Material | Density kg/m3 (lo-hi) | E GPa (lo-hi) | Basis | Common thicknesses (in) | Sources | How seen | Confidence |
|---|---|---|---|---|---|---|---|---|
| 1 | Balsa, medium (model grade) | 120-200 (163 median) | 3.9-6.0 | AG; Wikipedia row not labelled, Modalys column along grain | 1/32, 1/16, 3/32, 1/8, 3/16, 1/4, 1/2 | Wikipedia "Specific modulus"; IRCAM Modalys wood table; Pierre Daniels balsa page; Woodsolutions | search result only | two sources (E); density two sources |
| 2 | Basswood | 415-417 | 7.2-10.1 | AG; 1040 ksi quoted as bending at 12% MC; 1460 ksi not stated | 1/32, 1/16, 1/8, 3/16, 1/4 | Advantage Lumber; AHEC American Hardwood guide; forum quote of Wood Handbook | search result only | one source (E) |
| 3 | Museum / mat board (cotton) | not found | not found | n/a | not found | none with numbers | search result only | not found |
| 4 | Chipboard / greyboard | 550 (waste-paper board) | 2.0 (waste-paper board); patent 10-13 (furniture chip, not greyboard) | B (Sozen study); not stated (patent) | 1/16 single-ply; 0.060 and 0.080 in listed; 1-2 mm greyboard | Sozen 2022 study (BioResources); Sam Flax / Queen City listing; Yale architecture store; RCA shop | search result only | one source |
| 5 | Foam board, 3/16 in (paper-faced XPS/EPS) | not found | not found (effective) | n/a | 3/16 (listed; 4.8 mm) | UTSA makerspace listing; DuPont XPS pages; ASTM C393/D7250 scope | search result only | not found |
| 6 | Acrylic (PMMA), cast | 1180-1190 | 2.9-3.2 | Tensile modulus (T) for most; ISO/ASTM tension | 1/16 (cast, uncommon), 1/8 (3 mm), 3/16 (4.5 mm), 1/4 (5.5 mm) | McNeall spec sheet; Protolabs data sheet; Ultraplast datasheet; Princeton glossary; Acme Plastics; Alro | search result only | two sources |
| 7 | PLA, 3-D printed | 1252 (one source) | 2.1-3.7 | T; ASTM D638 (2.3) and ISO 527 (2.1-3.7); printed-part orientation varies | 1.75 mm filament; sheet thickness set by the print | Harvard PLA data sheet; Ultrafuse PLA data; Pro1 tough PLA; Eolas PLA Premium | search result only | two sources (E); one source (density) |
| 8 | Birch plywood, thin | 707 (birch panel study) | 7.0-8.6 | Direction not stated (EN 12369-2 F70 = 7.0; generic plywood 7-8.6) | 1/16 (1.5 mm, 3-ply); 1/8 (3 mm); 3/16 (not sourced in mm); 1/4 (6 mm) | Lee Valley; Woodcraft Baltic birch; Texas Art model ply; Rockler; EN 12369-2 comparison table | search result only | one source (birch-specific) |
| 9 | Piano / music wire (ASTM A228) | 7800-7850 | 190-210 | T (tensile test basis, not stated) | wire diameter not found | MakeItFrom ASTM A228 page; TotalMateria (Radcliff data sheet); Matmatch JIS G3522 (comparison only) | search result only | two sources (E); two sources (density) |
| 10 | MDF, thin (optional) | 700-850 | 2.2-3.8 | B (bending MOE, EN 310 basis) | not found | Scribd standard MDF table; MDF raw brochure; Pfleiderer styleboard data sheet; generic reference | search result only | two sources |

## Notes per material

**1. Balsa.** Density and stiffness both rise with density. The Wikipedia row (medium, 10 lb/ft3) gives 3.86 GPa at 163 kg/m3. The Modalys table gives 6.0 GPa at 160 kg/m3 along the grain. The gap between 3.9 and 6.0 GPa is not explained by the sources. A MakeItFrom value of 3.0 GPa (via a copy) is seen only as a snippet and is not used for the range. Grain direction matters: balsa is far softer across the grain.

**2. Basswood.** Two commercial sources give about 10.1 GPa. The Handbook-based figure of 1040 ksi (7.2 GPa) is second-hand (a forum quoting the Wood Handbook), and it is stated as bending at 12% moisture. Moisture content changes stiffness; the 12% basis is the standard reference. Density 415 kg/m3 is at 12% MC. Check the basswood row of Wood Handbook Table 5-3 before using the low end.

**3. Museum / mat board.** No modulus or density found. Monadnock and McMaster pages describe stiffness and cotton content but give no MPa. The ISO 5629 bending-stiffness method is the route to a number.

**4. Chipboard / greyboard.** Greyboard is a dense recycled-fibre board. The only measured E found is 2.0 GPa for a waste-paper board at 550 kg/m3 (one study). A patent quotes 10-13 GPa at 700-750 kg/m3, but for furniture chipboard, not greyboard, and it is not an independent test; it is not used. Thickness correction: Yale and Sam Flax listings are labelled "1/8" but are 0.080 in (2 mm), which is not 1/8 in (3.2 mm). No 1/8 in greyboard was confirmed.

**5. Foam board, 3/16 in.** The effective bending modulus of the sandwich was not found. Core-only figures seen: XPS core flexural modulus 1600 psi minimum (about 11 MPa, ASTM C203) and a tight-tolerance board at 1400-3000 psi (about 9.7-20.7 MPa). These describe the foam alone, not the paper-faced board, so they are not used. The effective value needs a sandwich bending test (ASTM C393 / D7250) or the manufacturer's facing-inclusive data.

**6. Acrylic (PMMA).** Density and E agree well across sources (2.9-3.2 GPa; 1.18-1.19 g/cm3). Tensile modulus is the usual basis. Impact-modified grades are lower; check the sheet's datasheet. Thickness conversions differ: Acme lists 1/4 in as 5.5 mm (0.217 in); other sources use about 6 mm. Acme gives tolerance of about plus or minus 10% (often under 5%).

**7. PLA.** The spread (2.1-3.7 GPa) comes from test standard (ASTM D638 vs ISO 527), grade (heat-resistant or tough blends) and print orientation. The density 1252 kg/m3 is from one filament data sheet; the 1240 figure in the brief is not confirmed. Printed-part stiffness is lower than bulk because of layer bonding.

**8. Birch plywood.** The 7.0 GPa value is the EN 12369-2 F70 class value. The source does not say the direction, so it is treated as "not stated". The 2022 birch study found stiffness depends strongly on angle to the face grain. Thickness is nominal; Woodcraft notes sizes are nominal. Measure the sheet before cutting fitted parts.

**9. Piano wire.** Density is consistent across sources. E is 190 GPa (MakeItFrom ASTM A228) and up to 210 GPa for a manufacturer's music wire data sheet (via TotalMateria). The JIS G3522 SWP-B value is a comparison only. One vendor notes its data is for reference, not design.

**10. MDF.** Bending MOE depends on density, thickness and moisture. The 2.2 GPa value (EN 310, 720 kg/m3) and 3.6-3.8 GPa values (other brochures and tables) differ by about 40%; the gap is not explained. Use the board supplier's EN 310 data for any real use. Thickness data not found.

## Not confirmed

- Museum / mat board: density, E, thicknesses (all not found).
- Chipboard / greyboard: E for greyboard itself; a 1/8 in greyboard thickness.
- Foam board 3/16 in: effective bending modulus of the paper-faced sandwich; density.
- Balsa: whether the Modalys 6.0 GPa and Wikipedia 3.86 GPa are both along the grain (Wikipedia row not labelled).
- Basswood: Wood Handbook Table 5-3 row (the 1040 ksi figure is second-hand).
- PLA: a density of 1240 kg/m3 (only 1252 found, one source).
- Birch plywood: direction of the 7.0 GPa value; 3/16 in thickness in mm.
- Piano wire: wire diameters commonly sold for model use.
- MDF: thickness dependence beyond the two-value spread.
- Engineering ToolBox and MakeItFrom pages could not be opened from this session; both should be allowed in the network settings to confirm the snippet values.
