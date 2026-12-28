# Books we read together

One book is one file in `content/books/`. To add a book:

1. Copy `content/books/hundred-dresses.json`, rename it, and rewrite every field in your own words.
   Never copy text from the book or from a published study guide.
2. `python3 -I tools/build_books.py` (refuses a file with the wrong counts).
3. `node tools/print_sheets.js` (makes the PDFs; fails if a side overflows).
4. Check the facts against the book before the child is marked on them.

## The two levels on paper
- **Level 0, words and names:** can she read six key words, and say who is who?
- **Level 1, what happened:** yes or no, four events in order, and tell it in three parts.

Deeper levels are talk only. Photos of her work are not put in this repo.
