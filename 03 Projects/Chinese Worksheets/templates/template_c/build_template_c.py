import json, html, sys, os
here = os.path.dirname(os.path.abspath(__file__))  # template folder: reads chars_sample.json, writes cards.html
chars = json.load(open(os.path.join(here, 'chars_sample.json'), encoding='utf-8'))
PER = 9  # 3 x 3 cards per page

def grid_box(ch, big):
    # 米字格 box: square with cross and diagonals, faint character to trace
    cls = 'trace big' if big else 'trace'
    return (f'<div class="{cls}"><svg viewBox="0 0 100 100" class="grid" aria-hidden="true">'
            '<rect x="1" y="1" width="98" height="98" fill="none" stroke="#c0452f" stroke-width="1.6"/>'
            '<line x1="50" y1="1" x2="50" y2="99" stroke="#c0452f" stroke-width="0.8" stroke-dasharray="4 3"/>'
            '<line x1="1" y1="50" x2="99" y2="50" stroke="#c0452f" stroke-width="0.8" stroke-dasharray="4 3"/>'
            '<line x1="1" y1="1" x2="99" y2="99" stroke="#c0452f" stroke-width="0.6" stroke-dasharray="2 3"/>'
            '<line x1="99" y1="1" x2="1" y2="99" stroke="#c0452f" stroke-width="0.6" stroke-dasharray="2 3"/>'
            '</svg>' + (f'<span class="faint">{html.escape(ch)}</span>' if ch else '') + '</div>')

def card(c, n):
    free = ''.join(f'<div class="free"><svg viewBox="0 0 100 100" class="grid"><rect x="1" y="1" width="98" height="98" fill="none" stroke="#2f7a52" stroke-width="1.4"/><line x1="50" y1="1" x2="50" y2="99" stroke="#2f7a52" stroke-width="0.7" stroke-dasharray="4 3"/><line x1="1" y1="50" x2="99" y2="50" stroke="#2f7a52" stroke-width="0.7" stroke-dasharray="4 3"/></svg></div>' for _ in range(3))
    words = ' · '.join(c.get('words', []))
    return (f'<section class="card"><header><span class="num">{n}</span>'
            f'<span class="py">{html.escape(c["pinyin"])}</span></header>'
            f'{grid_box(c["char"], True)}'
            f'<div class="free-row">{free}</div>'
            f'<footer>{html.escape(words)}</footer></section>')

pages = []
for p in range(0, len(chars), PER):
    chunk = chars[p:p+PER]
    cards = ''.join(card(c, p + i + 1) for i, c in enumerate(chunk))
    pages.append(f'<div class="page"><div class="sheet-head"><span>汉字练习</span><span class="meta">{chunk[0]["char"]} – {chunk[-1]["char"]}</span></div><div class="grid3">{cards}</div></div>')

doc = f'''<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="utf-8"><title>汉字练习 cards</title>
<style>
@font-face{{font-family:'WenKai Sheet';src:url('wenkai-subset.woff2') format('woff2')}}
@page{{size:Letter;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;background:#fff;color:#22262b;font-family:'WenKai Sheet','Kaiti SC',serif}}
.page{{width:8.5in;height:11in;padding:0.4in;overflow:hidden;page-break-after:always;display:flex;flex-direction:column}}
.sheet-head{{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #22262b;padding-bottom:4px;margin-bottom:10px;font-size:20px}}
.sheet-head .meta{{font-size:13px;color:#3a62a8}}
.grid3{{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:10px;flex:1;min-height:0}}
.card{{min-height:0;overflow:hidden;border:2.5px solid #22262b;border-radius:10px;padding:6px 8px;display:flex;flex-direction:column;background:#fffdf7;box-shadow:0 3px 0 #22262b}}
.card header{{display:flex;justify-content:space-between;align-items:center;font-size:13px}}
.num{{background:#ffd9c2;border:2px solid #22262b;border-radius:50%;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-weight:bold}}
.py{{color:#3a62a8;font-size:15px}}
.trace{{position:relative;width:100%;flex:1;min-height:0;margin:6px 0;border:1.5px solid #c0452f;}}
.trace .grid{{position:absolute;inset:0;width:100%;height:100%}}
.trace .faint{{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:min(150px,22vh);line-height:1;color:rgba(34,38,43,0.14)}}
.free-row{{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}}
.free{{position:relative;height:auto;aspect-ratio:1/1;border:1px solid #2f7a52}}
.free .grid{{position:absolute;inset:0;width:100%;height:100%}}
footer{{margin-top:6px;font-size:13px;color:#22262b;text-align:center;min-height:16px}}
</style></head><body>{''.join(pages)}</body></html>'''
open(os.path.join(here, 'cards.html'), 'w', encoding='utf-8').write(doc)
print('pages', len(pages))
