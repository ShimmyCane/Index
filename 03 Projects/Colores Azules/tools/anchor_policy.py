#!/usr/bin/env python3
"""Anchor policy for exploring palettes. Plain Python, no LLM.

Rule (the same one the page uses):
  - 10% of palettes revisit a kept blue (the favourites are checked again);
  - 90% explore a blue not yet judged;
  - once every blue has been judged, the palette uses two kept blues as anchors.
Returns the anchor hue(s) and which rule was used, so every palette can be analysed later.
"""
import random


def pick_anchor(judged, kept, all_blues, rng=random, revisit_share=0.10):
    """judged: set of blue hex codes already judged; kept: list of kept blue hex codes;
    all_blues: list of (hex, hue) pairs for the whole blue range. Returns a dict."""
    hue_of = dict(all_blues)
    kept = [h for h in kept if h in hue_of]
    unexplored = [(h, hue) for h, hue in all_blues if h not in judged]
    if kept and rng.random() < revisit_share:
        h = rng.choice(kept)
        return {"hue": hue_of[h], "extra": None, "source": "revisit"}
    if unexplored:
        h, hue = rng.choice(unexplored)
        return {"hue": hue, "extra": None, "source": "explore"}
    if kept:
        a, b = rng.choice(kept), rng.choice(kept)
        return {"hue": hue_of[a], "extra": [hue_of[b]], "source": "all"}
    h, hue = rng.choice(all_blues)
    return {"hue": hue, "extra": None, "source": "explore"}


if __name__ == "__main__":
    # a quick check: with favourites and nothing judged, about 10% should revisit
    blues = [("#%06X" % i, i % 360) for i in range(1, 200)]
    rng = random.Random(1)
    n = 5000
    revisit = sum(pick_anchor(set(), [blues[0][0], blues[5][0]], blues, rng)["source"] == "revisit" for _ in range(n))
    print("revisit share over", n, "draws:", round(revisit / n, 3))
