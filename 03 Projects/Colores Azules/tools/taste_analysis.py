#!/usr/bin/env python3
"""Plain readout of your choices, from an exported file. Plain Python, no LLM.

Use the page's "Export my data (JSON)" button, then:
  python3 tools/taste_analysis.py colores-azules-data.json

Prints: blue keeps against passes by hue band; left against right duel wins;
repeat agreement; and palette keep rates by harmony, style and anchor source.
It only counts; it does not decide anything for you.
"""
import json
import sys
from collections import Counter, defaultdict

HUE_BANDS = [(170, 186, "green-cyan"), (186, 203, "turquoise"), (203, 220, "sky"),
             (220, 237, "cornflower"), (237, 253, "ultramarine"), (253, 271, "violet-indigo")]


def hue_of(hex_):
    r, g, b = [int(hex_[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]
    mx, mn = max(r, g, b), min(r, g, b)
    if mx == mn:
        return 0.0
    d = mx - mn
    if mx == r:
        h = (g - b) / d + (6 if g < b else 0)
    elif mx == g:
        h = (b - r) / d + 2
    else:
        h = (r - g) / d + 4
    return (h * 60) % 360


def band(hue):
    for lo, hi, name in HUE_BANDS:
        if lo <= hue < hi:
            return name
    return "other"


def main(path):
    data = json.load(open(path))
    events = data.get("events", [])
    print("events:", len(events))
    blue = [e for e in events if e.get("family", "blue") == "blue"]
    picks = [e for e in blue if e.get("type") in ("keep", "duel", "both")]
    passes = [e for e in blue if e.get("type") == "pass"]
    by_band = defaultdict(lambda: [0, 0])
    for e in picks:
        by_band[band(hue_of(e["hex"]))][0] += 1
    for e in passes:
        by_band[band(hue_of(e["hex"]))][1] += 1
    print("\nblues by hue band (kept or won vs passed):")
    for _, _, name in HUE_BANDS:
        k, p = by_band[name]
        if k + p:
            print("  %-14s %3d vs %3d  (%.0f%% kept)" % (name, k, p, 100.0 * k / (k + p)))
    sides = Counter(e.get("side") for e in events if e.get("type") == "duel")
    print("\nduel wins by side:", dict(sides) or "none yet")
    agree = total = 0
    for i, e in enumerate(events):
        if not (e.get("is_repeat") and e.get("type") in ("keep", "pass")):
            continue
        for p in reversed(events[:i]):
            if p.get("hex") == e.get("hex") and p.get("type") in ("keep", "pass"):
                total += 1
                agree += p["type"] == e["type"]
                break
    print("repeat agreement: %d of %d" % (agree, total) if total else "repeat agreement: no repeats yet")
    pal = [e for e in events if e.get("family") == "palette" and e.get("type") in ("keep", "pass")]
    for field in ("harmony", "style", "source"):
        c = defaultdict(lambda: [0, 0])
        for e in pal:
            c[e.get(field) or "none"][0 if e["type"] == "keep" else 1] += 1
        if c:
            print("\npalettes by %s (kept vs passed):" % field)
            for key, (k, p) in sorted(c.items()):
                print("  %-20s %3d vs %3d" % (key, k, p))
    print("\nchoices by family:", dict(Counter(e.get("family", "blue") for e in events)))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: taste_analysis.py colores-azules-data.json")
    main(sys.argv[1])
