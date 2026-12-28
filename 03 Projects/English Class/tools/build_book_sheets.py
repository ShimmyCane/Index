"""Write the printable book worksheets in books/. Usage: python3 -I tools/build_book_sheets.py

One set of five levels plus a book report. BLANK works for any chapter book; a book entry only
changes the questions. All questions are our own; no text from any book is copied.
"""
import html
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "books"


def e(t):
    return html.escape(t)


def lines(n):
    return '<div class="ln"></div>' * n


def q(text, n=2, hint=""):
    return '<div class="q"><p>%s%s</p>%s</div>' % (e(text), ' <small>%s</small>' % e(hint) if hint else "", lines(n))


def table(head, rows, cls=""):
    h = "".join("<th>%s</th>" % e(x) for x in head)
    r = "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % e(c) for c in row) for row in rows)
    return '<table class="%s"><tr>%s</tr>%s</table>' % (cls, h, r)


def page(title, book, how, body):
    return ('<section class="sheet"><header><h1>%s</h1><p class="book">%s</p>'
            '<p class="name">Name ____________________  Date ____________</p></header>'
            '<p class="how">%s</p>%s</section>') % (e(title), e(book), e(how), body)


def parent(book, extra):
    body = table(["Level", "The question underneath", "When"], [
        ["1. What happened", "Who did what, and in what order?", "After each chapter"],
        ["2. Why they did it", "What did they feel and want? How do you know?", "After a chapter where someone makes a choice"],
        ["3. Me and the story", "Have I seen this? Would I do the same?", "Halfway, and at the end"],
        ["4. The author's choices", "Why tell it this way? What is left open?", "At the end"],
        ["5. My version", "What would I change, and what follows?", "Any time after the end"],
    ])
    body += ("<h2>How to use these</h2><ul>"
             "<li>One sheet at a sitting. Talk first, write second.</li>"
             "<li>She may draw, or say it while you write her exact words.</li>"
             "<li>Ask \"What in the book makes you think so?\" That one question carries levels 2 to 4.</li>"
             "<li>There is no answer key for levels 2 to 5. A different answer with a reason is a good answer.</li>"
             "<li>It is fine to stop at any level.</li></ul>") + extra
    return ('<section class="sheet"><header><h1>For the grown-up</h1><p class="book">%s</p></header>%s</section>') % (e(book), body)


def build(b):
    name = b["name"]
    pages = [parent(name, b.get("parent", ""))]
    pages.append(page("Before we read", name, "Look at the cover and the title. Guesses cannot be wrong.",
                      q("What do you think this book is about?", 3) + q("What on the cover or in the title gives you that idea?", 3)
                      + q("One thing I wonder about:", 3) + '<div class="draw">Draw what you think you will see.</div>'))
    pages.append(page("Level 1: What happened", name, "Fill in one row after each chapter. Short is fine.",
                      table(["Chapter and its title", "Who was in it", "What happened"],
                            [["%d." % i, "", ""] for i in range(1, b["chapters"] + 1)], "log")
                      + q(b["l1_end"], 3)))
    l2 = "".join(q(x, 2) for x in b["l2"]) + table(["A character", "What they did or said", "What they felt or wanted", "My clue (page)"],
                                                   [["", "", "", ""]] * 3, "why")
    pages.append(page("Level 2: Why did they do that?", name, "Look for clues. Write the page number where you found them.", l2))
    pages.append(page("Level 3: Me and the story", name, "You may write about yourself, someone you saw, or someone made up. You choose.",
                      "".join(q(x, 3) for x in b["l3"])
                      + table(["In the story", "In real life", "The same or different?"], [["", "", ""]] * 2, "why")))
    pages.append(page("Level 4: The author's choices", name, "The author could have written this many ways. Why this way?",
                      "".join(q(x, 3) for x in b["l4"])))
    pages.append(page("Level 5: My version", name, "Now you are the author.",
                      "".join(q(x, 2) for x in b["l5"]) + "<p>Write your scene:</p>" + lines(9)))
    pages.append(page("My book report", name, "Use your other sheets. Say it out loud first, then write.",
                      q("Title, author and illustrator:", 1) + q("The story in three sentences: at first, then, at the end.", 4)
                      + q("A character I thought about, and why:", 3) + q("Something the book made me think about my own life:", 3)
                      + q("What I think the author wanted readers to feel or ask:", 3)
                      + q("Who should read it, and why:", 2)))
    doc = ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width, initial-scale=1"><title>%s</title>'
           '<link rel="stylesheet" href="sheets.css"></head><body>'
           '<p class="print">Print this page: Share or File, then Print.</p>%s</body></html>\n') % (e(b["tab"]), "".join(pages))
    (OUT / b["file"]).write_text(doc, encoding="utf-8")


BLANK = {
    "file": "template.html", "tab": "Book sheets: blank", "name": "Book: ______________________", "chapters": 10,
    "l1_end": "The big problem in the story, and how it ended:",
    "l2": ["Choose a moment when someone made a choice. What was it?", "Why do you think they did it? What in the book tells you?"],
    "l3": ["Does anything here remind you of something you have seen or felt?", "What would you have done? Why?"],
    "l4": ["Who do we follow through the story? What would change if we followed someone else?",
           "What does the author never tell us? Why might they leave it out?", "Why do you think the book ends this way?"],
    "l5": ["What one thing will you change?", "What happens because of that change?"],
}

DRESSES = {
    "file": "hundred-dresses.html", "tab": "The Hundred Dresses: sheets",
    "name": "The Hundred Dresses, by Eleanor Estes, pictures by Louis Slobodkin", "chapters": 7,
    "parent": ("<h2>Before you start this book</h2><ul>"
               "<li>It is about teasing a classmate, and about the person who watches and says nothing. It can sit heavily, and that is part of it.</li>"
               "<li>Some teasing is about Wanda's family name and where they come from, including a slur for Polish people. Decide ahead how you will explain it.</li>"
               "<li>Do not ask her to confess anything. If she brings up something of her own, listen first. These answers can stay private.</li>"
               "<li>An apology does not always arrive, and the book does not tidy everything up. Let that stand.</li>"
               "<li>Some editions have a note about where the story came from. Read it after the last chapter, before level 4.</li></ul>"),
    "l1_end": "What did Wanda say she had, and what did the class find out they really were?",
    "l2": ["Wanda says she has a hundred dresses. Why might she say that?",
           "Peggy starts the game. Does she think she is being mean? What makes you think so?",
           "Maddie does not like the game. What stops her from saying so?"],
    "l3": ["Have you seen someone teased, or left out? What did the people watching do?",
           "Maddie has her own worry about clothes. Have you ever stayed quiet so people would not turn to you?"],
    "l4": ["We know what Maddie thinks, much more than what Wanda thinks. Why would the author do that?",
           "Why did Wanda put those faces in her drawings? Could there be more than one reason?",
           "Do Maddie and Peggy get to fix what happened? Why might the author end it that way?"],
    "l5": ["Tell one scene as Wanda sees it, or let Maddie speak up sooner. Which will you do?",
           "What changes for Wanda, Maddie and Peggy?"],
}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    build(BLANK)
    build(DRESSES)
    print("ok")
