#!/usr/bin/env python3
"""Draw a learner's profile page from a JSON file. Standard library only; sends nothing.

  python3 -I profile.py <profile.json> <page.html>

The JSON holds one entry per observed lesson (see sample_profile.json). Add an entry
after each lesson and run again: the word map keeps the newest status of each word and
the star table shows every date side by side. A real profile is private: keep it and
the page outside every repo. Writing inside a git folder is refused.
"""
import html, json, os, sys

E = lambda s: html.escape(str(s))
STATUS = [("focus", "Focus next", "#ffd9c2"), ("work", "Needs work", "#ffe9a8"),
          ("well", "Used well", "#cfe8cf"), ("heard", "Heard, not yet said", "#d3e8fb")]

def stars(n):
    return "not observed" if n is None else "★" * n + "☆" * (5 - n)

def page(p):
    lessons = sorted(p["lessons"], key=lambda x: x["date"])
    words = {}
    for L in lessons:
        for w in L.get("words", []):
            old = words.get(w["w"], {})
            words[w["w"]] = dict(w, seen=old.get("seen", []) + [L["date"]])
    out = [f'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
           f'<title>{E(p["learner"])}: Chinese profile</title><style>'
           'body{margin:0 auto;max-width:860px;padding:14px;background:#fff8ec;color:#3b3350;font:16px/1.45 system-ui,"PingFang SC",sans-serif}'
           'details{background:#fff;border:3px solid #3b3350;border-radius:18px;box-shadow:0 4px 0 #3b3350;margin:14px 0;padding:10px 14px}'
           'summary{font-size:20px;font-weight:700;cursor:pointer;min-height:36px}'
           '.chip{display:inline-block;border:2.5px solid #3b3350;border-radius:14px;padding:6px 10px;margin:4px;text-align:center;vertical-align:top}'
           '.chip b{display:block;font-size:26px}.chip span{display:block;font-size:12px}'
           'table{border-collapse:collapse;width:100%}td,th{border:1.5px solid #3b3350;padding:6px;text-align:left;vertical-align:top;font-size:14px}'
           '.s{white-space:nowrap;font-size:16px}h3{margin:12px 0 4px}</style>'
           f'<h1>{E(p["learner"])}: Chinese profile</h1><p>{E(p.get("note", ""))} Lessons observed: {len(lessons)}.</p>']
    out.append('<details open><summary>🗺️ Word and character map</summary><p>Colour shows what to do next. ? means the word is uncertain in the transcript.</p>')
    for theme in dict.fromkeys(w["theme"] for w in words.values()):
        out.append(f"<h3>{E(theme)}</h3>")
        for key, label, colour in STATUS:
            for w in words.values():
                if w["theme"] == theme and w["status"] == key:
                    mark = " ?" if w.get("unsure") else ""
                    out.append(f'<div class="chip" style="background:{colour}" title="{E(w.get("evidence", ""))}">'
                               f'<b>{E(w["w"])}{mark}</b><span>{E(w.get("py", ""))} · {E(w.get("en", ""))}</span><span>{label}</span></div>')
    out.append("</details>")
    for who, title in (("child", "⭐ Learner"), ("mentor", "⭐ Mentor")):
        out.append(f'<details open><summary>{title}</summary><table><tr><th>Area</th>' +
                   "".join(f"<th>{E(L['date'])}</th>" for L in lessons) + "<th>Why (latest)</th></tr>")
        names = dict.fromkeys(r["area"] for L in lessons for r in L["ratings"][who])
        for name in names:
            row = [next((r for r in L["ratings"][who] if r["area"] == name), None) for L in lessons]
            last = next((r for r in reversed(row) if r), None)
            out.append(f"<tr><th>{E(name)}</th>" +
                       "".join(f'<td class="s">{stars(r["stars"]) if r else "–"}</td>' for r in row) +
                       f'<td>{E(last["why"])} <i>({E(last["sure"])})</i></td></tr>')
        out.append("</table></details>")
    for L in reversed(lessons):
        out.append(f'<details{" open" if L is lessons[-1] else ""}><summary>📒 {E(L["date"])} · {E(L["title"])}</summary>'
                   f'<p><i>{E(L.get("source", ""))}</i></p>')
        for head, key in (("Lesson notes", "notes"), ("Report", "report"), ("Lessons learned", "learned"), ("Next focus", "next"), ("Lesson ideas", "ideas")):
            out.append(f"<h3>{head}</h3><ul>" + "".join(f"<li>{E(x)}</li>" for x in L.get(key, [])) + "</ul>")
        out.append("</details>")
    return "".join(out) + "</html>"

def in_repo(path):
    d = os.path.dirname(os.path.realpath(path))
    while d != os.path.dirname(d):
        if os.path.exists(os.path.join(d, ".git")):
            return True
        d = os.path.dirname(d)
    return False

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, dst = sys.argv[1:]
    sample = os.path.basename(src) == "sample_profile.json"
    if in_repo(dst) and not sample:
        sys.exit("Refused: a real profile page must be written outside every repo.")
    with open(src, encoding="utf-8") as fh:
        data = json.load(fh)
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write(page(data))
    print("Wrote", dst)
