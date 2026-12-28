"""Write the book pages in books/. Usage: python3 -I tools/build_book_sheets.py

For each book: a short worksheet set (four sides, large print, little writing) and, when the book has
a guide, a page for grown-ups with talk questions. All wording is our own; no book text is copied.
"""
import html
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "books"


def e(t):
    return html.escape(t)


def lines(n):
    return '<div class="hw"></div>' * n


def faces():
    f = [("&#128512;", "happy"), ("&#128546;", "sad"), ("&#128552;", "scared"), ("&#128544;", "angry"), ("&#128563;", "sorry")]
    return '<div class="faces">%s</div>' % "".join('<span><i>%s</i>%s</span>' % x for x in f)


def side(title, book, body):
    return ('<section class="side"><header><h1>%s</h1><p>%s</p></header>%s</section>') % (e(title), e(book), body)


def sheets(b):
    book = b["short"]
    one = side("1. Before we read", book,
               "<h2>My name</h2>" + lines(1) + "<h2>I think this book is about</h2>" + lines(2)
               + '<div class="draw"><span>Draw what you think you will see.</span></div>')
    two = side("2. What happened", book,
               "".join('<div class="part"><h2>%s</h2><div class="draw"></div>%s</div>' % (e(x), lines(1))
                       for x in ("First", "Then", "At the end")))
    three = side("3. How did they feel?", book,
                 "".join("<h2>%s</h2>%s<h3>because</h3>%s" % (e(x), faces(), lines(1)) for x in b["feel"]) + '<h2>Draw one face.</h2><div class="draw small"></div>')
    four = side("4. You and the story", book,
                "<h2>%s</h2>" % e(b["say"]) + '<div class="bubble">%s</div>' % lines(2)
                + "<h2>%s</h2>" % e(b["me"]) + '<div class="draw small"></div>' + lines(1)
                + '<h2>Color the stars for this book.</h2><p class="stars">&#9734; &#9734; &#9734; &#9734; &#9734;</p>')
    doc = ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width, initial-scale=1"><title>%s</title>'
           '<link rel="stylesheet" href="sheets.css"></head><body>%s%s%s%s</body></html>\n') % (e(b["tab"]), one, two, three, four)
    (OUT / (b["file"] + ".html")).write_text(doc, encoding="utf-8")


GUIDE_CSS = """
body{font-family:Andika,system-ui,sans-serif;background:#fbfaf6;color:#222;margin:0;line-height:1.55}
main{max-width:640px;margin:0 auto;padding:16px 16px 60px}
h1{font-size:1.7rem;margin:8px 0 0}h2{font-size:1.3rem;margin:28px 0 6px;border-bottom:1px solid #cfccc3}
a{color:#1d4f7a}
details{background:#fff;border:1px solid #cfccc3;border-radius:8px;margin:10px 0;padding:0 14px}
summary{min-height:52px;display:flex;align-items:center;cursor:pointer;font-weight:700}
.ask li{font-size:1.3rem;margin:10px 0}
textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #8d8a82;border-radius:6px;margin-bottom:12px}
small{color:#555}
"""

NOTES_JS = """
(function(){var K='ec.v1.booknotes',s={};try{s=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
var w=document.getElementById('notesWarn');
[].forEach.call(document.querySelectorAll('textarea[data-note]'),function(t){var id=t.getAttribute('data-note');
t.value=s[id]||'';t.addEventListener('input',function(){s[id]=t.value;
try{localStorage.setItem(K,JSON.stringify(s))}catch(e){w.textContent='This device cannot save notes. Copy them somewhere else.'}})})})();
"""


def fold(title, body):
    return "<details><summary>%s</summary>%s</details>" % (e(title), body)


def ul(items, cls=""):
    return '<ul class="%s">%s</ul>' % (cls, "".join("<li>%s</li>" % e(x) for x in items))


def guide(b):
    g = b["guide"]
    body = ['<p><a href="../index.html">Back to English Class</a></p>', "<h1>%s</h1>" % e(g["title"]), "<p>%s</p>" % e(g["by"]),
            "<p>%s</p>" % e(g["about"]),
            "<h2>Before you start</h2>" + ul(g["ready"]),
            "<h2>Reading it together</h2>" + ul(g["how"]),
            "<h2>Talk with her</h2><p><small>Open one part after you have read it. Later parts give the story away.</small></p>"]
    for i, (title, asks) in enumerate(g["talk"]):
        body.append(fold(title, ul(asks, "ask") + '<textarea rows="3" data-note="%s-%d" aria-label="Our notes: %s" placeholder="Our notes"></textarea>'
                         % (b["file"], i, e(title))))
    body.append("<h2>Going deeper, by talking</h2><p><small>Your five levels. No writing needed. Stop when it stops being fun.</small></p>")
    body += [fold(t, ul(a, "ask")) for t, a in g["levels"]]
    body.append("<h2>Words to talk about</h2>" + ul(g["words"]))
    body.append('<h2>Worksheets</h2><p><a href="%s.pdf">Two sheets, printed on both sides</a> (four short activities, one at a sitting).</p>' % b["file"])
    body.append('<p><small id="notesWarn">Notes stay on this device only.</small></p>')
    doc = ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width, initial-scale=1"><title>%s: reading together</title>'
           '<style>%s</style></head><body><main>%s</main><script>%s</script></body></html>\n') % (
               e(g["title"]), GUIDE_CSS, "".join(body), NOTES_JS)
    (OUT / (b["file"] + "-guide.html")).write_text(doc, encoding="utf-8")


BLANK = {
    "file": "template", "tab": "Book sheets: blank", "short": "Book: ______________________",
    "feel": ["One person: ____________ felt", "Another: ____________ felt"],
    "say": "If I were there, I would say", "me": "This reminds me of",
}

DRESSES = {
    "file": "hundred-dresses", "tab": "The Hundred Dresses: sheets", "short": "The Hundred Dresses",
    "feel": ["Wanda felt", "Maddie felt"],
    "say": "If I were Maddie, I would say", "me": "A time someone was left out",
    "guide": {
        "title": "The Hundred Dresses",
        "by": "By Eleanor Estes, pictures by Louis Slobodkin. First published 1944; a Newbery Honor book.",
        "about": ("Wanda wears the same faded blue dress every day, yet says she has a hundred dresses at home. "
                  "Peggy makes a game of teasing her. Maddie, Peggy's best friend, goes along and wishes she had not."),
        "ready": [
            "The quiet watcher is the heart of it, more than the teaser. It can sit heavily.",
            "Wanda is teased about their family name and where they come from, including a slur for Polish people. Decide ahead how you will explain it.",
            "Not everything gets fixed. Let that stand.",
            "Do not ask her to confess anything. If she brings up something of her own, listen first.",
            "Some editions have a note about the childhood episode behind the story. Keep it for after the end.",
        ],
        "how": [
            "Read it aloud to her. She can read a line or two when she wants to.",
            "One part at a sitting, then one question. That is enough.",
            "Answer a question yourself first now and then: a time you stayed quiet.",
            "If she is tired of it, stop. Coming back happy matters more than finishing.",
        ],
        "talk": [
            ("The beginning", ["What did you notice about Wanda?", "Is the game funny? Who is it funny for?",
                                                   "What would you do if you were standing there?"]),
            ("The middle", ["Why does Maddie stay quiet?", "What did you think when you saw the hundred dresses?",
                                                    "Did your idea about Wanda change?"]),
            ("The end", ["How does Maddie feel now? How do you know?", "Can saying sorry still help when someone has left?",
                                              "What might Wanda be trying to tell the girls?"]),
        ],
        "levels": [
            ("1. What happened", ["Tell me the story in your own words."]),
            ("2. Why they did it", ["Why do you think Wanda talked about the dresses?", "Did Peggy think she was being mean?"]),
            ("3. Me and the story", ["Who do you feel most like today: Wanda, Maddie or Peggy? Why?"]),
            ("4. The author's choices", ["We hear what Maddie thinks, much less what Wanda thinks. Why would the author do that?"]),
            ("5. My version", ["If Maddie had spoken up at the start, what happens next?"]),
        ],
        "words": ["teasing: making fun of someone", "courage: doing the right thing while scared", "ashamed: feeling bad about what you did",
                  "contest: a game to see whose work wins", "kindness: caring how someone else feels"],
    },
}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for book in (BLANK, DRESSES):
        sheets(book)
        if "guide" in book:
            guide(book)
    print("ok")
