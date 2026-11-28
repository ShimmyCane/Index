# Colores Azules tools (plain Python, no LLM)

- `colour_modes.py`: writes `data/colour_modes.js` (pure ROYGBIV families, blends of every pair).
- `palette_rules.py`: harmony and style rules; writes `data/palette_calibration.js` (20 palettes).
- `anchor_policy.py`: the anchor rule (10% revisit, 90% explore, then two-anchor palettes). Run it to check the revisit share.
- `taste_analysis.py`: reads an exported JSON (the page's "Export my data") and prints a plain readout.

Run from the project folder. The page does not need Python to run; these are for generating data and analysis.
