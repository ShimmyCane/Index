# Template B: practice sheet (汉字练习, five characters per page)

US Letter, five characters per page. Each character row has pinyin, 部首, 笔画, 结构, 形近字, a 笔顺 strip, nine practice boxes (three traced, one outline, two traced, three outline), 写法, 组词, 造句, and a 词语练习 row at the bottom.

Files
- `chars_sample.json`: the sample characters (generic words only).
- `make_template_b.py`: the generator, copied from `Chinese-Character-Sudoku/tools/make_practice_sheet.py`. Keep the two in step if one changes.
- `template_b_sample.pdf`: the sample, ten characters over two pages: 火 站 包 菜 过 / 行 给 也 这 年.

Run (needs `pip install shapely fonttools brotli playwright`, the stroke file from the Chinese Character Sudoku repo, and the LXGW WenKai package from npm)

    npm pack lxgw-wenkai-webfont && tar xzf lxgw-wenkai-webfont-*.tgz
    python3 make_template_b.py chars_sample.json \
        --strokes PATH/TO/Chinese-Character-Sudoku/assets/strokes.json \
        --font-dir package/files --title 汉字练习 --level 样例 --out out

Keep the words generic. No names, schools or places from any source text.
