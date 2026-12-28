"""Build books/ from content/books/*.json. Usage: python3 -I tools/build_books.py
then: node tools/print_sheets.js (makes the PDFs).

One JSON file is one book. A file with "about" gets a lesson page; every file gets a four-side
worksheet set for levels 0 and 1. All wording is our own; never copy text from a book.
"""
import html
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "books"


def e(t):
    return html.escape(t)


def need(ok, msg):
    if not ok:
        print("BUILD REFUSED:", msg)
        sys.exit(1)


def check(b):
    s = b["sheets"]
    i = b["id"]
    need(len(s["words"]) == 6, i + ": six words")
    need(sorted(s["whoOrder"]) == list(range(len(s["who"]))), i + ": whoOrder")
    need(sorted(s["orderShown"]) == list(range(len(s["order"]))), i + ": orderShown")
    need(len(s["truefalse"]) == 4 and len(s["order"]) == 4, i + ": four statements and four events")


def page(title, style, body, script=""):
    return ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1"><title>%s</title>%s</head>'
            '<body>%s%s</body></html>\n') % (e(title), style, body, "<script>%s</script>" % script if script else "")


# ---------- worksheets ----------
def lines(n):
    return '<div class="hw"></div>' * n


def side(title, book, note, body):
    return ('<section class="side"><header><h1>%s</h1><p>%s</p></header><p class="note">%s</p>%s</section>'
            % (e(title), e(book), e(note), body))


def sheets(b):
    s, t = b["sheets"], b["title"]
    words = "".join('<div class="word"><span class="dot"></span>%s</div>' % e(w) for w in s["words"])
    one = side("Level 0: Words", t, "Read each word out loud. Color the circle when you read it by yourself.",
               '<div class="words">%s</div><h2>Draw one of the words.</h2><div class="draw"></div>' % words)
    who = s["who"]
    match = "".join('<div class="match"><b>%s</b><i></i><i></i><span>%s</span></div>' % (e(who[n][0]), e(who[s["whoOrder"][n]][1]))
                    for n in range(len(who)))
    two = side("Level 0: Who is who?", t, "A grown-up may read this to you. Draw a line from each name.",
               match + '<h2>Draw one of them.</h2><div class="draw"></div>')
    tf = "".join('<div class="tf"><p>%s</p><p class="yn"><span>yes</span><span>no</span></p></div>' % e(x[0]) for x in s["truefalse"])
    order = "".join('<div class="ord"><span class="box"></span><p>%s</p></div>' % e(s["order"][n]) for n in s["orderShown"])
    three = side("Level 1: What happened", t, "After the whole book. A grown-up may read each line.",
                 "<h2>Circle yes or no.</h2>" + tf + "<h2>What came first? Write 1, 2, 3, 4.</h2>" + order)
    four = side("Level 1: Tell it", t, "Say it out loud first. Then draw, and write one line.",
                "".join('<div class="part"><h2>%s</h2><div class="draw"></div>%s</div>' % (x, lines(1))
                        for x in ("First", "Then", "At the end")))
    link = '<link rel="stylesheet" href="sheets.css">'
    (OUT / (b["id"] + "-sheets.html")).write_text(page(t + ": sheets", link, one + two + three + four), encoding="utf-8")


# ---------- lesson page ----------
def ul(items, cls=""):
    return '<ul class="%s">%s</ul>' % (cls, "".join("<li>%s</li>" % e(x) for x in items))


def fold(title, body):
    return "<details><summary>%s</summary>%s</details>" % (e(title), body)


def note(b, key, label):
    return '<textarea rows="3" data-note="%s-%s" aria-label="Our notes: %s" placeholder="Our notes"></textarea>' % (b["id"], key, e(label))


CHECKS = [("words", "Side 1: read the words"), ("who", "Side 2: matched who is who"),
          ("events", "Side 3: yes or no, and the order"), ("tell", "Side 4: told the story in three parts")]


def lesson(b):
    s = b["sheets"]
    rows = "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % e(c) for c in r) for r in b["lessons"])
    check_rows = "".join(
        '<fieldset><legend>%s</legend>%s</fieldset>' % (e(label), "".join(
            '<label><input type="radio" name="%s" value="%s"> %s</label>' % (k, v, v) for v in ("on her own", "with help", "not yet")))
        for k, label in CHECKS)
    answers = (ul(["%s: %s" % (n, d) for n, d in s["who"]]) + ul(["%s %s" % (x[0], x[1].upper()) for x in s["truefalse"]])
               + "<ol>%s</ol>" % "".join("<li>%s</li>" % e(x) for x in s["order"]))
    body = ['<main><p><a href="index.html">All books</a> · <a href="../index.html">English Class</a></p>',
            "<h1>%s</h1><p>%s</p><p>%s</p>" % (e(b["title"]), e(b["by"]), e(b["about"])),
            '<p class="print"><a href="%s-sheets.pdf">Print her worksheets</a> (two sheets, both sides)</p>' % b["id"],
            "<h2>The plan</h2><p>She works at level 0 (words and names) and level 1 (what happened). "
            "Everything deeper is talk.</p><table><tr><th>Sitting</th><th>Read</th><th>Do</th><th>Sheet</th></tr>%s</table>" % rows,
            "<h2>Before you start</h2>" + ul(b["ready"]) + "<h2>Reading it together</h2>" + ul(b["how"]),
            "<h2>Talk with her</h2><p><small>Open a part after you have read it. Later parts give the story away.</small></p>"]
    body += [fold(t, ul(a, "ask") + note(b, "talk%d" % i, t)) for i, (t, a) in enumerate(b["talk"])]
    body.append("<h2>Check her work</h2><p>Mark what you saw. This is our own quick check, not a reading test.</p>"
                + check_rows + '<p id="verdict" class="verdict" aria-live="polite"></p>' + note(b, "check", "check"))
    body.append(fold("Answers (for grown-ups)", answers))
    body.append("<h2>If she wants more, by talking</h2>" + "".join(fold(t, ul(a, "ask")) for t, a in b["spoken"]))
    body.append('<p><small id="warn">Your marks and notes stay on this device only.</small></p></main>')
    style = '<link rel="stylesheet" href="book.css">'
    (OUT / (b["id"] + ".html")).write_text(page(b["title"] + ": reading together", style, "".join(body), LESSON_JS % b["id"]), encoding="utf-8")


LESSON_JS = """
(function(){var K='ec.v1.booknotes',B='%s',s={};try{s=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
function save(){try{localStorage.setItem(K,JSON.stringify(s))}catch(e){document.getElementById('warn').textContent='This device cannot save notes. Copy them somewhere else.'}}
[].forEach.call(document.querySelectorAll('textarea[data-note]'),function(t){var id=t.getAttribute('data-note');t.value=s[id]||'';t.addEventListener('input',function(){s[id]=t.value;save()})});
var R=[].slice.call(document.querySelectorAll('input[type=radio]')),names=[];
R.forEach(function(r){if(names.indexOf(r.name)<0)names.push(r.name);r.checked=s[B+'-'+r.name]===r.value;r.addEventListener('change',function(){s[B+'-'+r.name]=r.value;save();verdict()})});
function verdict(){var got=names.map(function(n){return s[B+'-'+n]}),out=document.getElementById('verdict');
if(got.some(function(x){return !x})){out.textContent='Mark all four to see a suggestion.';return}
if(got.indexOf('not yet')>=0)out.textContent='Stay at levels 0 and 1. Practise the part marked "not yet" with the next book.';
else if(got.every(function(x){return x==='on her own'}))out.textContent='Ready to try level 2 by talking.';
else out.textContent='Nearly there. One more book at this level.'}
verdict()})();
"""


def shelf(books):
    items = "".join('<li><a href="%s.html">%s</a></li>' % (b["id"], e(b["title"])) for b in books)
    body = ('<main><p><a href="../index.html">English Class</a></p><h1>Books we read together</h1><ul class="ask">%s</ul>'
            '<p><a href="blank-sheets.pdf">Blank worksheets for any chapter book</a></p></main>') % items
    (OUT / "index.html").write_text(page("Books we read together", '<link rel="stylesheet" href="book.css">', body), encoding="utf-8")


def main():
    OUT.mkdir(exist_ok=True)
    books = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "content" / "books").glob("*.json"))]
    for b in books:
        check(b)
        sheets(b)
        if "about" in b:
            lesson(b)
    shelf([b for b in books if "about" in b])
    print("built", [b["id"] for b in books])


if __name__ == "__main__":
    main()
