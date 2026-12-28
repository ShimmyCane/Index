# A better website, and a better way to look after it

Research only, 2026-12-28. Nothing on the website was changed.
Looked at: the home page at phone, iPad and desktop widths (in a test browser, not a real iPad), its code, and its change history.

## In short

The page tries to be two things: a list of your projects, and a playground for looks. The playground has grown much bigger than the list. **Recommendation: make the home page a calm, plain list (option B) and move the playful looks to their own page.**

## 1. What is confusing now

**Too much to scroll.**
- There are 61 tiles in five groups. On a phone the page is about 4,000 pixels tall, nearly five screens. On an iPad it is about three.
- There is no search and no short "my usual ones" row at the top.
- Tiles are big shapes with only a name. Nothing says what a project is or whether it is finished.

**Shape, size and colour mean nothing.** A big triangle is not more important than a small hexagon. The eye looks for a reason and finds none.

**Too many controls that sound alike.**

| Control | What it really does |
|---|---|
| "Reorder" button, top left | Drag tiles. Saved on this device only |
| "Reorder & favourites: on", in the gear panel | Only sorts Nursery by how often you open things. It does not control the Reorder button or the hearts |
| Heart on every tile | Marks the tile. It does not move it or collect favourites anywhere |
| Six styles in the gear panel | Six different pages to keep working |
| "Edit blocks" (Bauhaus style only) | A second, different arranging tool |

**What you arrange is not what others see.** Dragging changes only your device. The real order is written in the file. The Nursery can also reshuffle itself as you use it.

**The groups mix two ideas.** Four groups are topics (Games, Learning, Family, Architecture). "Nursery" means "not finished". So Shimmy Specs, still a nursery project, sits under Architecture, and Drawing on Vellum, which has moved to its own home, still sits under Nursery.

**The pages do not match each other.** The category pages (click "Games") look different, have no hearts or dragging, and put the gear bottom right. The home page puts it top right.

**Hard to look after.**
- One project's line carries up to four styling choices (two sizes, a shape, a colour), plus a tracking name in Nursery. The colour is then replaced by a script anyway.
- Behind the page are about 2,700 lines of style and script. Most serve the looks, not the list.
- About 100 saved changes have touched `index.html` since October 2026 (59 of them in November).
- The gear panel still links a review dated 2026-11-22.

## 2. Options

### A. Tidy what is there
Rename the confusing switch, gather hearted tiles into a "Favourites" row, add a search box, fix the two misplaced tiles.

- Good: small job, nothing you like is lost.
- Bad: six styles and several arranging tools remain, so it will get confusing again.
- **Add / move / remove:** as today. Edit a line in `index.html` with its styling codes, or ask Claude.

### B. One calm page, one line per project (recommended)
One look. Small, even cards grouped by topic. Search at the top, then Favourites, then the groups. Colour follows the group, so it means something. The six styles move to a separate "Play" page.

Each project is one plain line in `index.html`:

```html
<li><a href="https://.../Snake-Cube/">Snake Cube</a></li>
```

- Good: you can read the file. The page gets much shorter. The category pages keep coming from the same list. No build step for the home page, and it still opens by double-click.
- Bad: the most work up front. The playful looks leave the front door.
- **Add:** copy a line into a group, change the link and name.
- **Move:** cut the line, paste it in another group.
- **Remove:** delete the line.
- You can do this on the GitHub website (open the file, press the pencil, save) or tell Claude "move Primes to Games".

### C. A separate list file, edited with a form
The projects live in one data file (name, link, group, short description). The page draws itself from it. A free online editor such as Pages CMS can show that file as a form.

- Good: no code to look at. Easy to add descriptions and status.
- Bad: another service to sign in to and give access to your repository (check what it asks for before agreeing). More parts that can break. If the data is a separate `.json` file, the page no longer works by double-click (a `.js` list file avoids that, but a form editor may not handle it). The category page builder must be rewritten. It also changes your current rule that content lives in `index.html`.
- **Add / move / remove:** fill in or delete a row in the form and save.

## 3. Recommendation and first steps

**Choose B.** It fixes the main problem (too much going on) and keeps the habit you already have. Move to C later only if editing lines still bothers you.

1. Answer the questions below.
2. Claude makes a trial page beside the current one, so you can compare on your iPad. The live page stays as it is.
3. If you like it: swap it in, and move the styles to "Play".
4. Write the group rules in three lines (where new things go, what "Nursery" means), so every session follows them.
5. Update the schematic, code summary and the steps that add tiles.

Keep a simple habit: the page changes only when a project is added, moved or removed. New looks go to "Play".

## 4. Questions for you

1. Who is the home page mainly for: you, the children, or visitors?
2. What feels most confusing: finding things, the controls, or editing it?
3. May the six styles move to a "Play" page? Do any need to stay in front (you liked the Bauhaus editor)?
4. You asked earlier for hearts and drag-to-reorder. Keep both, or hearts only?
5. Should "Nursery" hold every unfinished project, or should projects sit by topic with a small "growing" mark?
6. Do you want one short line of description under each name?
7. Do you want to edit the page yourself, or mostly ask Claude?

## 5. Sources

Only web **search summaries** could be read. Opening the pages themselves was blocked in this session, so treat these as leads to check, not as verified advice.

- Show the main things first and tuck the rest away: [NN/g, homepage topic](https://www.nngroup.com/topic/homepage/), [NN/g, homepage design principles](https://nngroup.com/articles/homepage-design-principles/)
- Many links are fine when well grouped: [Jared Spool, link-rich home pages](https://articles.centercentre.com/?p=105)
- Loading a data file fails when a page is opened by double-click: [MDN](https://developer.mozilla.org/docs/Web/HTTP/CORS/Errors/CORSRequestNotHttp)
- Online editor for files in a GitHub repository: [Pages CMS](https://github.com/pagescms/pagescms). Another option of the same kind: [Sveltia CMS](https://github.com/sveltia/sveltia-cms)

The findings about your own page come from the files and screenshots, not from these sources.
