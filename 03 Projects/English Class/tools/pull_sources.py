"""Pull public-domain texts from Project Gutenberg, verify each title, and cut candidate passages.

Usage (from anywhere): python3 -I tools/pull_sources.py
Writes raw text to content/raw/ (kept for checking) and candidates to content/passages_candidates.json.
Every candidate has status "unreviewed": a reviewer (or the tutor's review step) must mark it before the applet uses it.
Refuses a source whose title line does not match. Uses only the Python standard library.
"""
import json
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "sources.json"
RAW = ROOT / "content" / "raw"
OUT = ROOT / "content" / "passages_candidates.json"
MIN_WORDS, MAX_WORDS = 60, 160


def fetch(num):
    urls = [f"https://www.gutenberg.org/cache/epub/{num}/pg{num}.txt",
            f"https://www.gutenberg.org/files/{num}/{num}-0.txt"]
    last = None
    for u in urls:
        try:
            req = urllib.request.Request(u, headers={"User-Agent": "english-class-nursery/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8-sig", errors="replace")
        except Exception as e:  # network or 404: try the next address
            last = e
    raise RuntimeError(f"gutenberg {num}: {last}")


def strip_gutenberg(text):
    start = re.search(r"\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG.*?\*\*\*", text, re.S)
    end = re.search(r"\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG.*?\*\*\*", text, re.S)
    body = text[start.end() if start else 0: end.start() if end else len(text)]
    return body.strip()


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    groups = re.findall(r"[aeiouy]+", w)
    n = len(groups)
    if w.endswith("e") and n > 1 and not w.endswith(("le", "ee")):
        n -= 1
    return max(1, n)


def grade(text):
    words = re.findall(r"[A-Za-z']+", text)
    sents = [s for s in re.split(r"[.!?]+", text) if re.search(r"[A-Za-z]", s)]
    if not words or not sents:
        return None
    syl = sum(syllables(w) for w in words)
    return round(0.39 * len(words) / len(sents) + 11.8 * syl / len(words) - 15.59, 1)


def main():
    cfg = json.loads(SRC.read_text(encoding="utf-8"))
    RAW.mkdir(parents=True, exist_ok=True)
    candidates = []
    for src in cfg["sources"]:
        raw = fetch(src["gutenberg"])
        head = raw[:3000]
        if src["title"].lower() not in head.lower():
            print(f"REFUSED {src['id']}: title '{src['title']}' not found in the Gutenberg header")
            sys.exit(1)
        body = strip_gutenberg(raw)
        (RAW / f"{src['id']}.txt").write_text(body, encoding="utf-8")
        paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", body)]
        n = 0
        for i, p in enumerate(paras):
            wc = len(p.split())
            if not (MIN_WORDS <= wc <= MAX_WORDS):
                continue
            if p.isupper() or p.count('"') > 6 or p.startswith(("CHAPTER", "Chapter")):
                continue
            n += 1
            candidates.append({
                "id": f"{src['id']}-p{i:05d}",
                "source": src["id"], "gutenberg": src["gutenberg"], "title": src["title"],
                "author": src["author"], "year": src["year"], "licence": src["licence"],
                "text": p, "words": wc, "grade_estimate": grade(p),
                "status": "unreviewed"
            })
        print(f"{src['id']}: {n} candidate paragraphs")
    OUT.write_text(json.dumps({"note": "Candidates only. Each needs review before use; see status.",
                               "candidates": candidates}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(candidates)} candidates)")


if __name__ == "__main__":
    main()
