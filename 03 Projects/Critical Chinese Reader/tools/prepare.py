#!/usr/bin/env python3
"""Turn a marked-up text into the article the reader opens, and check it.

Run: python3 -I tools/prepare.py <original.md> <marked.txt> <out.json> --id ch-01 --title "..." [--dict data/dict]
Needs: pip install pypinyin; node (for the second pinyin reader). Keep real texts outside the repo, or in private/.

Marked file, one block at a time:
    @p03            a paragraph (add h1, h2 or h3 for a heading)
    我/还/没[méi]{not yet}/走/。      words split by /, [pinyin] when the tools are wrong, {meaning here;;question for the person checking}
    = I have not left yet.            the English of the line above

Checks that stop the build: the words must rebuild the original exactly, ids are unique, every Chinese character has one syllable,
every sentence has English. Checks that raise a question for a person: the two pinyin tools disagree and nobody decided,
a decided reading is unknown to the dictionary, or an English sentence is oddly long or short."""
import argparse, hashlib, json, os, re, subprocess, sys, unicodedata
from pypinyin import lazy_pinyin, Style
HERE = os.path.dirname(os.path.abspath(__file__))
HAN = re.compile(r'[\u3400-\u9fff]')
SENT = re.compile(r'([^/\[\]{}]+)(?:\[([^\]]*)\])?(?:\{([^}]*)\})?')

def plain(s):          # no tone marks, to compare the sound only (ü kept)
    s = unicodedata.normalize('NFD', s.lower())
    return unicodedata.normalize('NFC', ''.join(c for c in s if c not in '\u0304\u0301\u030c\u0300'))
def toneof(s):
    return next((i for i, c in enumerate('\u0304\u0301\u030c\u0300', 1) if c in unicodedata.normalize('NFD', s)), 0)

def load_dict(folder):
    d = {}
    for i in range(64):
        s = open(os.path.join(folder, '%02d.js' % i), encoding='utf-8').read()
        d.update(json.loads(re.search(r'\] = (\{.*\});', s, re.S)[1]))
    return d

# Light syllables as spoken, for words the tools often read with a full tone. A reading decided in the marked file wins.
LIGHT = {'东西': 'dōng xi', '箱子': 'xiāng zi', '房子': 'fáng zi', '地方': 'dì fang', '舒服': 'shū fu', '明白': 'míng bai', '晚上': 'wǎn shang', '爸爸': 'bà ba',
         '妈妈': 'mā ma', '粮食': 'liáng shi', '招呼': 'zhāo hu', '馒头': 'mán tou', '这儿': 'zhè r', '那儿': 'nà r', '哪儿': 'nǎ r', '一会儿': 'yí huì r', '家里': 'jiā li',
         '上海': 'Shàng hǎi', '北京': 'Běi jīng'}
def light(w):
    if w in LIGHT: return LIGHT[w].split()

def sandhi(chars, sy, base):
    """The changes of 不 and 一 as spoken: bú before a falling tone, yí before falling, yì before the others."""
    out = list(sy)
    for i, c in enumerate(chars):
        if c not in '不一' or base[i]: continue
        nxt = i + 1 if i + 1 < len(chars) else None
        t = toneof(sy[nxt]) if nxt is not None and sy[nxt] else None
        if c == '不': out[i] = 'bú' if t == 4 else 'bù'
        elif i and chars[i - 1] in '第十' or (nxt is not None and chars[nxt] in '月日号') or t is None: out[i] = 'yī'
        elif i and nxt is not None and chars[i - 1] == chars[nxt]: out[i] = 'yi'
        else: out[i] = 'yí' if t == 4 or chars[nxt] == '个' else 'yì'
    return out

def main():
    ap = argparse.ArgumentParser()
    for a in ('original', 'marked', 'out'): ap.add_argument(a)
    ap.add_argument('--id', required=True); ap.add_argument('--title', required=True); ap.add_argument('--dict', default=os.path.join(HERE, '..', 'data', 'dict'))
    a = ap.parse_args()
    original = open(a.original, encoding='utf-8').read()
    paras, errors, cur = [], [], None
    for n, line in enumerate(open(a.marked, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line: continue
        if line[0] == '@':
            m = re.fullmatch(r'@(p\d{2,4})(?: (h[1-3]))?', line)
            if not m: sys.exit('line %d: bad paragraph mark' % n)
            cur = {'id': m[1], 'sentences': []}
            if m[2]: cur['h'] = int(m[2][1])
            paras.append(cur)
        elif line.startswith('= '): cur['sentences'][-1]['en'] = line[2:].strip()
        else:
            toks = [SENT.fullmatch(x) for x in re.split(r'/(?![^{]*\})', line) if x]
            if not all(toks): sys.exit('line %d: cannot read a word' % n)
            cur['sentences'].append({'id': '%ss%d' % (cur['id'], len(cur['sentences']) + 1), 'raw': [(m[1], m[2], m[3]) for m in toks]})

    # 1. The words must rebuild the original exactly.
    norm = '\n'.join(re.sub(r'^#+ ', '', b.strip()) for b in re.split(r'\n\s*\n', original.strip()))
    built = '\n'.join(''.join(w for s in p['sentences'] for w, _, _ in s['raw']) for p in paras)
    if norm != built:
        i = next((k for k, (x, y) in enumerate(zip(norm, built)) if x != y), min(len(norm), len(built)))
        errors.append('text differs from the original at character %d' % i)
    ids = [p['id'] for p in paras]
    if len(set(ids)) != len(ids): errors.append('paragraph ids repeat')

    D = load_dict(a.dict)
    sents = [s for p in paras for s in p['sentences']]
    texts = [''.join(w for w, _, _ in s['raw']) for s in sents]
    second = [json.loads(x) for x in subprocess.run(['node', os.path.join(HERE, 'pinyin_second.js')], input='\n'.join(texts), capture_output=True, text=True, check=True).stdout.splitlines()]
    words, stats = {}, {'words': 0, 'decided': 0, 'asked': 0}
    for s, text, two in zip(sents, texts, second):
        one = []
        for w, _, _ in s['raw']:
            one += lazy_pinyin(w, style=Style.TONE) if all(HAN.match(c) for c in w) else [(lazy_pinyin(c, style=Style.TONE)[0] if HAN.match(c) else '') for c in w]
        if not len(one) == len(two) == len(text): sys.exit('%s: syllable count does not match' % s['id'])
        dec, pick, toks, i = [False] * len(text), list(two), [], 0
        for w, py, note in s['raw']:
            if py is None and light(w): pick[i:i + len(w)] = light(w); dec[i:i + len(w)] = [True] * len(w)
            elif py is None and (w[-1] == '个' or (len(w) > 1 and w[-1] in '着地得' and w not in D)):     # 看着, 三个, 慢慢地, 气得
                pick[i + len(w) - 1] = {'着': 'zhe', '个': 'ge', '地': 'de', '得': 'de'}[w[-1]]
            if py is not None:
                sy = py.split()
                if len(sy) != len(w): sys.exit('%s: %s has %d characters and %d syllables' % (s['id'], w, len(w), len(sy)))
                pick[i:i + len(w)] = sy; dec[i:i + len(w)] = [True] * len(w)
            i += len(w)
        pick = sandhi(text, pick, dec)
        i = 0
        for w, py, note in s['raw']:
            t, ask = {'t': w}, None
            if HAN.search(w):
                stats['words'] += 1
                t['py'] = pick[i:i + len(w)]
                if note:
                    here, _, q = note.partition(';;')
                    if here: t['here'] = here
                    if q: ask = q
                if any(HAN.match(c) and not x for c, x in zip(w, t['py'])): errors.append('%s: %s lacks a syllable' % (s['id'], w))
                known = D.get(w, [])
                if known and w not in words: words[w] = [[k[1], k[2]] for k in known][:5]
                if not known:                                   # no entry for the whole word: carry its longest known parts
                    j = 0
                    while j < len(w):
                        k = next((k for k in range(len(w), j, -1) if w[j:k] in D), j + 1)
                        if w[j:k] in D: words.setdefault(w[j:k], [[x[1], x[2]] for x in D[w[j:k]]][:5])
                        j = k
                flat = plain(''.join(t['py'])).replace(' ', '')
                if py is not None: stats['decided'] += 1
                if known and flat.replace('er', 'r') not in [plain(k[1]).replace(' ', '').replace('er', 'r') for k in known]:
                    ask = ask or 'The dictionary reads this as %s.' % ', '.join(sorted({k[1] for k in known}))
                elif py is None and not light(w):
                    bad = [j for j in range(i, i + len(w)) if plain(one[j]) != plain(two[j]) or (toneof(one[j]) != toneof(two[j]) and toneof(one[j]) and toneof(two[j]) and text[j] not in '一不')]
                    # Disagreement is settled when the dictionary has one reading for the word and it is the one shown.
                    if bad and len({k[1].lower() for k in known}) != 1:
                        ask = ask or 'Two tools disagree: %s or %s.' % (' '.join(one[i:i + len(w)]), ' '.join(two[i:i + len(w)]))
                if ask: t['ask'] = ask; stats['asked'] += 1
            toks.append(t); i += len(w)
        r = len(s.get('en', '').split()) / max(1, len(HAN.findall(text)))
        if not s.get('en'): errors.append('%s: no English' % s['id'])
        elif len(text) > 14 and not 0.35 < r < 1.3: print('look: %s English is oddly long or short (%.2f)' % (s['id'], r))
        s.pop('raw'); s['zh'], s['tokens'] = text, toks
    if errors: sys.exit('STOP\n' + '\n'.join(errors))
    for p in paras:
        for s in p['sentences']:
            for t in s['tokens']:
                if 'ask' in t: print('ask: %s %s [%s] %s' % (s['id'], t['t'], ' '.join(t['py']), t['ask']))
    body = {'format': 1, 'id': a.id, 'title': a.title, 'source_hash': hashlib.sha256(original.encode()).hexdigest(), 'paragraphs': paras, 'words': words}
    json.dump(body, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('ok: %d paragraphs, %d sentences, %d words (%d decided by hand, %d questions)' % (len(paras), len(sents), stats['words'], stats['decided'], stats['asked']))

if __name__ == '__main__': main()
