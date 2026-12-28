# Template C: printed card style (汉字练习)

Nine cards per Letter page in a 3×3 grid. Each card: a number, pinyin, a 米字格 box with a faint character to trace over, three free-practice boxes, and two example words.

Files
- `chars_sample.json`: the characters, pinyin and example words (generic words only).
- `build_template_c.py`: writes `cards.html` from the JSON. Nine characters per page.
- `render_pdf.py`: prints `cards.html` to `template_c_sample.pdf` with Chrome (`/usr/bin/google-chrome`).
- `wenkai-subset.woff2`: LXGW WenKai subset (SIL OFL 1.1), listed in `THIRD-PARTY.md`.
- `template_c_sample.pdf`: the sample, nine characters: 火 站 包 菜 过 行 给 也 这.

Run
    python3 build_template_c.py && python3 render_pdf.py

Keep the words generic. No names, schools or places from any source text.
