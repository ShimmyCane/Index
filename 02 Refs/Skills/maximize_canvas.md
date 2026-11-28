# Maximizing Webpage Canvas

Purpose: give the content (the colours, the game, the board) as much of the screen as possible, and move everything secondary out of sight. Lessons from Colores Azules (2026-11-28), where the top of the page was taking space the colours needed.

Run this when a page shows too many menu items, headings or explanations above the main content, or when the user says the screen feels cluttered.

## Steps

1. **Count what is above the content.** List every heading, subtitle, menu button and status line that sits above the main thing. Target: the main content starts within the first 20% of the screen on a phone.
2. **Cut the subtitle first.** A one-line title is enough. Put any "about" text in the settings panel.
3. **Keep three top-level menu items at most.** Typical keep: the main screen, the main action (for example Tournament), and one optional screen that appears only when switched on. Everything else moves to the settings panel under a "Screens" heading.
4. **Close the settings panel when a screen is chosen.** Otherwise the user lands on a screen with the panel still open.
5. **Keep counts small.** Put status (kept, synced, build) on one line in the header. The sign-in link lives there too, so it is easy to find.
6. **Fit the main content to the viewport height.** Use `min(62vh, 520px)`-style heights, not fixed pixels, so a card or board never runs off the bottom.
7. **Choose the layout by content shape, not by screen size alone.**
   - Items that are compared side by side (two colour squares) can sit in two columns when they are small.
   - Items that need width (a palette of five colours) stack one above the other, full width.
8. **Tighten the gaps.** Use 1 to 3 px between tiles, not 10 px. Remove heavy borders and rounded corners where the content is the decoration.
9. **Make labels quiet.** Small, thin text on the tile, so the colour or picture does the work.
10. **Keep tap targets at least 44 to 48 px tall** even when the screen is crowded.
11. **Check the layout at two sizes.** An iPhone in portrait and an iPad. Both must show the main content without sideways scroll.

## Checks

- Headless screenshots at device scale 2, of every main screen, then look at them before sending. Read the image file to confirm the layout.
- The page has no sideways scroll (`scrollWidth <= innerWidth`) at each size.
- No JavaScript errors while switching screens.
- Stacked and side-by-side items each show their full content (no empty stripes, no clipped labels).

## Pitfalls seen

- **Empty stripes:** flex children of a tile need `height: auto; align-self: stretch` or they collapse to zero height. The palette cards were blank for this reason.
- **Cached data files:** a changed data script can be served from the browser cache. Add a version query (`data/x.js?v=2`) and bump it with each change to the data.
- **Duplicate attributes:** two `class` attributes on one element silently keep only the first. Check the markup after an edit.
- **Hidden elements:** a `hidden` class needs `display: none !important` or a later rule can show it again.
- **Two layouts from one rule:** when the layout depends on window width, test both sides of the breakpoint, or a phone in landscape can get the iPad layout.

## Lessons to carry forward

- Do not add a menu item for a screen the user rarely opens. Put it in settings.
- A layout decision needs a screenshot. Describe the layout in words only after seeing it.
- Ask the user which of two layouts they want before merging, and show both.
