# Ying's template: large blank writing rows (汉字练习)

US Letter, five characters per page (`--rows 1` to `6`). Prototype.

Each row has the pinyin (blue) above the character (green), and the stroke order (red) above eight blank boxes (black). Below the rows are each character's words and sentence (orange). A purple rule closes the top and the bottom of the page.

Sentences are read from the JSON. A character without one shows its words only. No LLM is called yet.

Files
- `make_template_ying.py`: the generator. It uses the stroke, font and PDF functions of `../template_b/make_template_b.py`.
- `chars_sample.json`: the same sample characters as template B.
- `template_ying_sample.pdf`: the sample, ten characters over two pages.

Run (the stroke data and font come from two npm packages)

    npm pack hanzi-writer-data && tar xzf hanzi-writer-data-*.tgz && mv package strokes
    npm pack lxgw-wenkai-webfont && tar xzf lxgw-wenkai-webfont-*.tgz
    python3 make_template_ying.py chars_sample.json \
        --strokes strokes --font-dir package/files --out out

`--plain` removes the dashed centre lines from the boxes.

Keep the words generic. No names, schools or places from any source text.
