# Drawing on Vellum: convo v1.1

2026-12-24. The 2.1.0 rewrite. The same questions, with pictures, are in `rewrite/review.html`.

> Archive the website as v2. Prepare a gherkin a user report schematics. Whatever documents you need for a rewrite. I want the code architecture cleaned up. I will also take graphic changes and other new features if you think is necessary. Lay it out for me (html with options, then I paste back in) After review use agents and execute.

> No archive as 170. Start new at 210

## How I read you

- "The website" is Drawing on Vellum. The archive is 1.7.0, in `v1.7.0/`. The rewrite is 2.1.0.
- Building, and agents, start after your answers.
- The live page is not changed until you say to switch.

## Questions

1. **How to rebuild it:** Your saved work and 50 tests depend on what it does today.
   - Step by step, beside the live app: A copy at next/ is taken apart one area at a time. The tests run after each. Usable all the way. (suggested)
   - From a blank page: The cleanest start, with nothing to use until late. Small behaviours you rely on are easier to lose.
   - Tidy app.js only: Quickest. Splits the big file and leaves the rest. No new screen.

2. **What it is written in:**
   - Plain JavaScript in layers: No build step. Still opens from a file and from GitHub Pages. A script checks the layers. (suggested)
   - JavaScript modules: Stricter borders between files. No longer opens by double-clicking the file.
   - TypeScript with a build step: Catches more mistakes early. Every change needs a build before it shows.

3. **Your saved work:** Nothing is renamed or removed in any of these.
   - Same projects, plus "Save a copy": First thing built: one file that holds a whole project, to keep before you try 2.1.0. V0.12 and V1.7.0 keep working on the same projects. (suggested)
   - A separate copy until I switch: Safest for trying things. What you draw in the new one is moved over at the switch.
   - New database tables: Allows a cleaner shape. The older versions stop seeing new work.

4. **Side panel:**
   - Thin strip, one panel at a time: The table gets the full width. ⚙️ stays in the lower right, on the strip, so it covers nothing. (suggested)
   - Loose cards: Put Sheets, Model or AI anywhere. More freedom, more to tidy.
   - As now: All panels in one long column.

5. **Buttons for what you picked:** Today these are on the sheet, in the panel, in ⚙️, in 🧰, and in nine bars.
   - One bar above the tools: It changes with what you picked: a sheet, a print set, lines, a picture, a 3-D view. Nothing sits on the drawing. (suggested)
   - Tools down the side: The same single bar, with the tools on the left or right edge by the hand you choose.
   - As now

6. **Icons:**
   - One drawn set: Bold lines, the same on iPad and PC, with the name under each. (suggested)
   - Emoji, as now: They look different on each device.

7. **The table:** Green, maple and ivory stay in ⚙️.
   - Calmer table: Paler, thinner edge, tools along one side. The drawings stand out. (suggested)
   - As now: Strong green, wooden edge, tools all round.
   - No table: Paper on a plain ground. Tools only in the toolchest.

8. **On a phone:**
   - Look, flip, talk, note: Drawing tools are put away. Good for checking a set on site. (suggested)
   - Every tool, as now

9. **Drafting:** Most of these are the gaps found when tracing your section details. (pick any)
   - [multi] Rectangle, circle, arc, polyline: One object each, with sizes you can type. (suggested)
   - [multi] Snap: To ends, middles, crossings and right angles. (suggested)
   - [multi] Better text: Several lines, upper and lower case, sizes, and a leader that bends and stays attached. (suggested)
   - [multi] Hatch control: Angle, spacing, weight. Adds masonry in section, loose fill and grout. (suggested)
   - [multi] Hidden lines: Dashed lines for what is behind, in plans and elevations.

10. **Sheets and model:**  (pick any)
   - [multi] Find a sheet: Type part of a number or name and go there. (suggested)
   - [multi] Draw the cut on the plan: Draw a line, point which way to look, and the section is made. Move the line and the section follows. (suggested)
   - [multi] Compare two versions: Added, removed and changed parts in different colours.
   - [multi] Window into another project: Bind a copy or keep it linked, like an X-ref.
   - [multi] Options A, B, C of a design: Branches of one model.

11. **Files:**  (pick any)
   - [multi] Print sheets to PDF at scale: Choose sheets, paper and scale. (suggested)
   - [multi] Pull PDFs from Dropbox: You would first register a free Dropbox app and give me its key name. Until then the iPad file picker does this.
   - [multi] Pull PDFs from Google Drive or Box: The same, with one sign-in set up for each.
   - [multi] STL for 3-D printing: Added to DXF, GLB and JSON.

12. **Leave behind in 1.7.0:** Ticked ones are not carried over. They still work in the archive. Anything unticked is kept, and loaded only when you use it. (pick any)
   - [multi] Rain and sag tests
   - [multi] Skating, bird and pedal animation: 3 of your 71 sheets are tracks.
   - [multi] Splats
   - [multi] Paper that wears: Ghosts of erased lines, tatty edges.
   - [multi] The link to V0.12: The folder stays; ⚙️ would link to 1.7.0 only. (suggested)

13. **When you look:**
   - Twice: Once when the inside is new and it still looks the same. Once when the new screen and features are in. (suggested)
   - After every step: More say, and it waits for you more often.
   - Only at the end: Fastest, and the most to change if I read you wrong.

14. **What goes live:**
   - Steps go live at next/: You try them on the iPad. The main page stays 1.7.0 until you say switch. (suggested)
   - Nothing until it is finished: It stays in one pull request.

15. **Agents:** More agents use more of your plan at once.
   - Four builders and a checker: One each for saving, board, tools and screen. The checker compares it with 1.7.0. I write the shared rules and join the work. (suggested)
   - Two builders: Slower, lighter on your plan.

16. **A line drawn inside an open lens:** Left from the last round.
   - Goes on the detail sheet (suggested)
   - Goes on the section, as now

17. **Anything else:** What bothers you, or what is missing.
