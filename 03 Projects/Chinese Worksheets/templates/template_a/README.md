# Template A: stroke-by-stroke writing sheet (layout only)

A layout spec for a 会写字 sheet, based on a photo the user sent of a published worksheet. The photo and that sheet's text, title and code are not copied here: this file describes the grid only.

Layout, front of the page
- Header: worksheet title on the left, a 姓名 line on the right, then the level and sheet number.
- One block per character, stacked down the page. Each block has a label bar: pinyin and the character on the left, two example words on the right.
- Row 1 (writing order): the boxes build the character one stroke at a time. The first boxes show the strokes in order, with small numbered start dots; the later boxes show the full character.
- Row 2 (tracing): the first boxes are a grey guide the child traces over; the rest are blank for the child to write.
- Row 3 (free writing): empty boxes with faint dashed centre lines.
- Grid boxes are square, with dashed centre lines. Thin dark rule between blocks.
- A row of spare space at the foot of the page for one sentence to copy.

Back of the page: the same blocks for the next characters.

Notes
- Suits the 第5级 list (`tools/practice_chars_level5.json` in the Sudoku repo), which has the same character set.
- Needs stroke data for each character (`assets/strokes.json`).
- Build: not yet written. Build from template B's generator, with this grid.
