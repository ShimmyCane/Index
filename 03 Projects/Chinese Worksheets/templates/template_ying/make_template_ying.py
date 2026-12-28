#!/usr/bin/env python3
"""Ying's template: US Letter, a few large rows of blank writing boxes.

Each row: pinyin (blue) above the character (green), the stroke order (red)
above a row of blank boxes (black). Under the rows, the words and a sentence
for each character on the page. A rule closes the top and the bottom.

The sentences come from the JSON. A character without one shows its words only,
so an AI-written sentence can be added to the JSON later.

Usage:
  python3 make_template_ying.py chars_sample.json --strokes STROKES \
      --font-dir FONTDIR [--rows 5] [--plain] [--out out]

Stroke data, fonts and Chrome work as in ../template_b/make_template_b.py.
"""
import argparse
import base64
import html
import json
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'template_b'))
import make_template_b as tb  # noqa: E402

GREEN, RED, PALE_RED, BLUE = '#1f7a45', '#c62f27', '#eda49f', '#2456c4'
INK, ORANGE, PURPLE = '#16181b', '#d96a12', '#6b3fb0'
BOXES = 8          # blank boxes in a row
BOX = 82           # box size (px)
LEFT = 80          # width of the character column (px)
STRIP = 34         # height of the stroke-order line (px)


def stroke_order(ch):
    """One small picture per stroke: the new stroke dark red, earlier ones pale."""
    st = tb.strokes(ch)['strokes']
    width = BOXES * BOX
    step = min(34, width / len(st))
    size = min(28, step - 3)
    out = ''
    for k in range(len(st)):
        t = tb.tf(k * step, (STRIP - size) / 2, size, 0)
        if k:
            out += f'<path transform="{t}" d="{" ".join(st[:k])}" fill="{PALE_RED}"></path>'
        out += f'<path transform="{t}" d="{st[k]}" fill="{RED}"></path>'
    return out


def blank_boxes(y, plain):
    width = BOXES * BOX
    out = ''
    if not plain:
        d = ''.join(f'M{1 + (i + .5) * BOX} {y}v{BOX}' for i in range(BOXES)) + f'M1 {y + BOX / 2}h{width}'
        out += f'<path d="{d}" fill="none" stroke="#c4c7cb" stroke-width=".7" stroke-dasharray="3 4"></path>'
    d = ''.join(f'M{1 + i * BOX} {y}v{BOX}' for i in range(BOXES + 1)) + f'M1 {y}h{width}M1 {y + BOX}h{width}'
    return out + f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="1.6" stroke-linecap="square"></path>'


def row(c, plain):
    ch, py = c['char'], c.get('pinyin', '')
    h = STRIP + BOX + 2
    left = (f'<svg width="{LEFT}" height="{h}" viewBox="0 0 {LEFT} {h}" role="img" '
            f'aria-label="{tb.esc(ch)} {tb.esc(py)}">'
            f'<text x="34" y="24" text-anchor="middle" font-size="22" fill="{BLUE}">{tb.esc(py)}</text>'
            f'{tb.glyph(ch, 0, STRIP + 7, 68, GREEN, 2)}</svg>')
    right = (f'<svg width="{BOXES * BOX + 2}" height="{h}" viewBox="0 0 {BOXES * BOX + 2} {h}" role="img" '
             f'aria-label="{tb.esc(ch)} 的笔顺和空格">{stroke_order(ch)}{blank_boxes(STRIP, plain)}</svg>')
    return f'<section style="display:flex">{left}{right}</section>'


def usage_line(c):
    words = '　'.join(tb.esc(w) for w in c.get('words', []))
    sentence = tb.esc(c.get('sentence', ''))
    return (f'<div style="display:flex;gap:18px;white-space:nowrap;overflow:hidden">'
            f'<b style="font-weight:400;color:{GREEN}">{tb.esc(c["char"])}</b>'
            f'<span style="min-width:140px">{words}</span><span>{sentence}</span></div>')


def sheet(chunk, page, pages, a):
    rule = f'3px solid {PURPLE}'
    return (f'<div class="sheet" style="width:816px;height:1056px;box-sizing:border-box;overflow:hidden;'
            f'padding:36px 40px 28px;background:#fff;color:{INK};'
            f"font-family:'WenKai Sheet','Kaiti SC',KaiTi,serif;display:flex;flex-direction:column\">"
            f'<header style="display:flex;align-items:baseline;border-bottom:{rule};padding-bottom:8px">'
            f'<h1 style="margin:0;font-size:28px;font-weight:400;letter-spacing:2px">{tb.esc(a.title)}</h1>'
            f'<div style="margin-left:auto;font-size:17px">姓名 ______________　日期 __________</div></header>'
            f'<div style="display:flex;flex-direction:column;gap:12px;padding-top:12px">'
            f'{"".join(row(c, a.plain) for c in chunk)}</div>'
            f'<section style="margin-top:18px;padding-left:{LEFT}px;font-size:18px;line-height:28px;color:{ORANGE}">'
            f'{"".join(usage_line(c) for c in chunk)}</section>'
            f'<footer style="margin-top:auto;border-top:{rule};padding-top:6px;text-align:center;font-size:14px">'
            f'{page} / {pages}</footer></div>')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('chars_json')
    ap.add_argument('--strokes', required=True, help='assets/strokes.json, or a folder of <char>.json files')
    ap.add_argument('--font-dir', help='LXGW WenKai package files/ folder')
    ap.add_argument('--title', default='汉字练习')
    ap.add_argument('--rows', type=int, default=5, choices=range(1, 7), help='characters per page')
    ap.add_argument('--plain', action='store_true', help='no dashed centre lines in the boxes')
    ap.add_argument('--out', default='out')
    ap.add_argument('--chrome', default='/usr/bin/google-chrome')
    a = ap.parse_args()

    tb._source = tb.load_strokes_source(a.strokes)
    with open(a.chars_json, encoding='utf-8') as fh:
        data = json.load(fh)
    if isinstance(data, dict):
        data = data['chars']
    missing = [c['char'] for c in data if not tb.strokes(c['char'])]
    if missing:
        sys.exit('No stroke data for: ' + ''.join(missing))

    chunks = [data[i:i + a.rows] for i in range(0, len(data), a.rows)]
    body = ''.join(sheet(chunk, p, len(chunks), a) for p, chunk in enumerate(chunks, 1))

    font_b64 = None
    if a.font_dir:
        text = html.unescape(re.sub(r'<[^>]+>', '', body))
        font_b64 = base64.b64encode(tb.font_bytes(text, a.font_dir)).decode()

    os.makedirs(a.out, exist_ok=True)
    html_path = os.path.join(a.out, 'ying.html')
    pdf_path = os.path.join(a.out, 'ying.pdf')
    with open(html_path, 'w', encoding='utf-8') as fh:
        fh.write(tb.document(body, a.title, font_b64))
    tb.to_pdf(html_path, pdf_path, a.chrome)
    print('HTML:', html_path, '\nPDF:', pdf_path)


if __name__ == '__main__':
    main()
