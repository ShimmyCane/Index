#!/usr/bin/env python3
"""Cut CC-CEDICT into 64 small files, so a tap on a word loads about 100 KB and not the whole dictionary.
Run: python3 -I tools/build_dict.py <cedict.json from npm cedict-json> <TSCharacters.txt from OpenCC>
Writes data/dict/00.js to 63.js (file = first simplified character mod 64) and data/dict/ts.js (traditional to simplified).
An entry is [traditional or "", pinyin with tone marks, "meaning / meaning"]. Source: CC-CEDICT, CC BY-SA 4.0."""
import json, os, re, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'dict')
MARK = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü', 'm': 'm̄ḿm̌m̀m', 'n': 'n̄ńňǹn'}

def tone(s):
    m = re.fullmatch(r'([A-Za-zü:]+)([1-5])', s)
    if not m: return s
    p, t = m[1].replace('u:', 'ü').replace('U:', 'Ü').replace('v', 'ü'), int(m[2]) - 1
    if t == 4: return p
    low = p.lower()
    i = low.find('a') if 'a' in low else low.find('e') if 'e' in low else low.find('o') if 'ou' in low else max([k for k, c in enumerate(low) if c in 'iouü'] or [-1])
    if i < 0: return p
    c = MARK[low[i]][t]
    return p[:i] + (c.upper() if p[i].isupper() else c) + p[i + 1:]

def main():
    rows = json.load(open(sys.argv[1], encoding='utf-8'))
    shards = [dict() for _ in range(64)]
    for r in rows:
        s = r['simplified']
        if not re.match(r'[\u3400-\u9fff]', s): continue
        t = '' if r['traditional'] == s else r['traditional']
        eng = [e for e in r['english'] if not e.startswith('CL:')] or r['english']
        shards[ord(s[0]) % 64].setdefault(s, []).append([t, ' '.join(tone(x) for x in r['pinyin'].split()), ' / '.join(eng)])
    os.makedirs(OUT, exist_ok=True)
    for i, d in enumerate(shards):
        # ordinary words before surnames and place names, which CC-CEDICT writes with a capital
        for v in d.values(): v.sort(key=lambda e: e[1][:1].isupper())
        with open(os.path.join(OUT, '%02d.js' % i), 'w', encoding='utf-8') as f:
            f.write('/* CC-CEDICT, CC BY-SA 4.0. Built by tools/build_dict.py. */\n(window.CCR_DICT = window.CCR_DICT || {})[%d] = %s;\n' % (i, json.dumps(d, ensure_ascii=False, separators=(',', ':'))))
    ts = {}
    for line in open(sys.argv[2], encoding='utf-8'):
        p = line.rstrip('\n').split('\t')
        if len(p) == 2 and p[1].split(' ')[0] != p[0]: ts[p[0]] = p[1].split(' ')[0]
    with open(os.path.join(OUT, 'ts.js'), 'w', encoding='utf-8') as f:
        f.write('/* Traditional to simplified, from OpenCC (Apache-2.0). Built by tools/build_dict.py. */\nwindow.CCR_TS = %s;\n' % json.dumps(ts, ensure_ascii=False, separators=(',', ':')))
    print(sum(map(len, shards)), 'words')

if __name__ == '__main__': main()
