# Colores Azules: convo v0.3

Round 3: the other colour sets, palettes, and how to learn Jimmy's palette taste. Nothing is built yet beyond the first pass of palettes.

## What is happening now

- **Blends not showing:** they work in a fresh browser. The likely cause is a cached copy of the colour data file. The page now loads it with a version number (`?v=2`), so the new file is fetched.
- **Pure colours:** ROYGBIV families, 12 shades each. Working as intended.
- **Palettes: not based on your favourite colours.** They come from five fixed harmony patterns applied to a spread of starting hues, scored for how far apart the colours sit. Your kept blues do not feed into them yet. That is the gap to close.

## What the harmony rules say

From a quick search (no palette style sources came back, see the gap below):

- **Complementary:** two colours opposite each other on the wheel. ([Wikipedia: Color harmony](https://Www.Wikipedia.org/wiki/Color_harmony))
- **Analogous:** several neighbouring hues. ([Wikipedia: Color harmony](https://Www.Wikipedia.org/wiki/Color_harmony))
- **Triadic:** three hues about 120 degrees apart. Easier to control than tetradic. ([Graduate School: Tetradic, split complementary and square](https://www.graduateschool.edu/learn/interior-design/color-harmonies))
- **Split complementary:** a base colour and the two colours beside its complement. Less harsh than a direct complementary pair. ([Graduate School](https://www.graduateschool.edu/learn/interior-design/color-harmonies))
- **Tetradic and square:** two complementary pairs, or four colours evenly spaced. Needs a clear hierarchy. ([Luminous Landscape: cool, warm, split, tetradic and square](https://luminous-landscape.com/color-harmonies-4-cool-warm-split-tetradic-and-square/))
- **Rule of thumb:** one dominant hue, with the others as support; a common split is 60-30-10. ([G2: colour schemes](https://www.g2.com/articles/color-schemes))

## Gap in the research

Palette presets and styles (pastel, vintage, neon, muted, and so on) and the other palette settings did not come back. A second search is needed before those are defined.

## A way to formalise taste (proposal)

1. **Describe every palette by a few numbers:** hue spread, lightness spread, average saturation, how many colours are near the dominant hue, and contrast between the lightest and darkest colour.
2. **Learn from choices:** Jimmy compares pairs of palettes ("which one?") and rates a few on a 1 to 5 scale, with a tag for why (for example "too bright", "too busy", "calm"). A simple model is then fitted from those choices to the numbers above.
3. **Anchor on favourites:** palettes start from Jimmy's kept blues (their hue and lightness), so the palette is built around something he already likes.
4. **Keep it inspectable:** the model is a short list of rules and weights in a Python file, with the choices logged so an LLM can review them later.

## Questions for Jimmy

1. **Anchor:** should palettes always include one of your kept blues, or only lean toward them?
2. **Styles:** which of these do you want to choose from: pastel, muted or earthy, vivid, vintage, neon, monochrome, high contrast, calm? Add any others.
3. **Size:** always five colours, or sometimes three or four?
4. **Dominance:** should one colour be clearly dominant (60-30-10), or should they be even?
5. **Calibration:** I'd like about 30 quick pair choices and 15 palette ratings. Is that acceptable as a first round?
6. **Merge:** the pure colour and cache fixes are ready. The palettes are a first pass, so I'll merge with that noted unless you want palettes held back.
