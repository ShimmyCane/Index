# Drawing on Vellum: convo v1.0

2026-12-23. The CAD tools, and detail bubbles you can zoom into (v1.5.0).

> Yes, please build the cad based tool set

> Right here is example in the project [CMU] one is a section call out it's got a bunch of bubbles and what I'm going to do is I'm going to create a series of additional [vellum] sheets that allow me to just be composed on it as those details now these sheets are not gonna be as big right because they're much smaller sheets, but what I would like to do is also to have a [lens] view so that if I were to really squiggle and zoom in on the section call out I will see the detail [...] just [at] a smaller scale and I want to be able to link it and save it as a stack as well and go from there

## The CAD tools

In **🧰 → CAD**. Any of them can be one of your own buttons.

| Tool | What it does |
|---|---|
| **Select** (key V) | Tap a line, or drag a box: left to right takes what is wholly inside, right to left whatever it touches. Drag to move, **○** turns, **□** resizes. **Copy, Paste, Duplicate, Group, Delete** |
| **Colour pen** | Eight colours, four weights. With lines selected, a colour or weight changes only those |
| **Text** | Drag from the thing to where the words go. Tap the words to change them |
| **Dimension** | Straight, aligned or angle. It snaps to the ends of lines |
| **Hatch** | Drag round an area, or tap inside closed lines. A list of materials |

**↶ Undo** (or Ctrl+Z) now takes back the last change of any kind on the sheet: a move, a delete, a paste, not just the last line.

## The lens

A detail sheet shows inside its bubble when you zoom in.

1. On the section, pick **🧰 → CAD → Lens** and tap inside a bubble (or drag from its middle outwards).
2. Either choose a sheet and press **Link**, or press **＋ New detail sheet**.
3. A new detail sheet is small, numbered under the section (F1 gives F1.1), and its paper is the bubble itself, with the section faint underneath to draw over.
4. Zoom into the bubble: the detail appears, at the scale of the section. **Double tap** it with the hand to open the detail.
5. **Lens** on a linked bubble offers **Open**, **Stack** and **Unlink**. A detail has a button back to its bubble. **See the F1 stack** takes the linked details with it.

**To try it on your example:** the small detail you already drew sits at the same place as one of the bubbles. On the section callouts sheet, pick **Lens**, tap that bubble, and choose the sheet marked "(drawn here)".

## How I read you

- "Value sheets" are vellum sheets; a "length view" is a lens.
- A detail drawn **in place** (on top of its bubble, as yours is) is shown exactly where it lies. A sheet drawn elsewhere is shrunk to fit the bubble.
- One detail to a bubble. One detail may be linked to several bubbles.

## What it does not do

- The detail covers the section's lines inside the bubble; they show very faint. A line you draw there belongs to the section, not the detail, and the page tells you so. The eraser leaves hidden lines alone.
- The small pictures of sheets (seen from far off) do not show lenses.
- **V0.12** and other copies of the page from before today show text, dimensions and hatches as plain red lines.
- Not tried on a real iPad, Apple Pencil or Safari.

## Questions

1. **Drawing inside an open lens.** Where should the line go?
   - On the section, as now, with a message
   - Straight onto the detail sheet (suggested, if you find yourself trying it)
2. **The bubble's label.** It reads `🔍 F1.2`. Should it also say the detail's name?
   - Number only, as now (suggested)
   - Number and name

## Later the same day: a shorter bar, the shield, tutorial mode, shortcuts

> The more tool should not exist instead all the tools should be folded into the toolbox and really we just need pencil move. Erase talk and back [...] back is [written] a stroke and that doesn't seem right fit is pretty useful too.

> I don't know what a ra[e]sing shield does. I would like it to be an actual object that I can drop down there I can rotate and then I can use the eraser button to just erase the portion that is shielded. [...] sag and rain [...] should be removed off of the sheet panel same with shade the back those should just be accessible from the menu in the setting button. There should be tutorial mode [...]

> For the versions panel say 3-D versions since that specifically for tracking the 3-D model

> For the sheets panel, I would like you to introduce indents to suggest how things are going to be stacked

> Give me a popup or panel that allows me to click on the command and then assign a shortcut by pressing the key on the keyboard, and then saving this as a profile [...] synced to the database, and it will set as the default profile whenever I load it for the first time, but in the future, a local device will remember their own [...]

> You don't need my approval for database edits

| You asked | What is there now |
|---|---|
| A shorter bar | Pencil, Move, Erase, Talk, **Undo** (it used to say "Stroke"), Fit, 🧰 Tools. Insert and Redo are in Tools. The ⋯ More tab is gone |
| A real erasing shield | 🧰 → Erasers → **Erasing shield** lays a plate on the sheet. Drag, ↻ turn, ◢ size, ✕ remove. **Erase** then works only through its openings |
| Rain, Sag, Shade the back in settings | **⚙️ → The sheet in use**. A turned-over sheet keeps a ⇋ button to turn it back |
| Tutorial mode | **⚙️ → ⓘ Tutorial mode**. Tap an ⓘ; nothing is pressed. A pill turns it off |
| 3-D versions | The panel's name |
| Indented sheet list | Under what it lies on, else under the number above it (A1.2 under A1), else under the sheet its bubble is on |
| Keyboard shortcuts | **⚙️ → ⌨️ Keyboard shortcuts**, or **?**. Tap a command, press a key. **Save to database** to give a new device the same set |

## How I read you

- An **erasing shield** is the drafting tool: the metal protects, the openings let the eraser through. So "erase the portion that is shielded" is what shows through the openings.
- "Back is [written] a stroke" is the button label, which said "Stroke".
- A new device takes the database's keys **once**, the first time it can (signed in, and no key changed on it yet).

## Questions

3. **The shield.** Did you want the openings (as built), or everything under the plate rubbed out?
4. **Shortcuts to start with.** New ones: T text, D dimension, L lens, S shield, N new sheet, C toolchest, M full screen, R talk, [ and ] sheets. Change any in the panel.
