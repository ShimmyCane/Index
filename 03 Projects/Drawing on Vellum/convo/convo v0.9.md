# Drawing on Vellum: convo v0.9

2026-12-23. Stacks by sheet number, underlays, rescale, several animations (v1.4.0).

> Several instances, please
>
> I have noticed that there is no redo button. Maybe that should show up with the new button advanced options and that will open up the second [row] with all the tools inside the tools.
>
> I like the French curve and the ruler. I also like the measuring after measuring, there should be a checkmark, and if I click on the checkmark, the measurement itself will be drawn into the detail as part of the drawing. I think that's important. Otherwise, it will fade with a new measurement.
>
> How many items on top of the [drawing] paper seem to have [their] own scale it should scale in and out as the view [...] scales in and out

> Also, I would like to be an ability to underlay graphics like snapshots as if they were a plan as well. You know defining the plans don't really mean that much if it's a plan or a [section] or detail, it's helpful for sure but it doesn't need to show up on the title. I would rather keep it simple
>
> In addition, I would like to be able to re-number the prefixes like sheet a sheet B I would like to be able to say A1 a 2 a three a 1.1 a 1.2. [...] that would help me organize it in a vertical stack and so when I say hey, I wanna see the a stack. They'll just set it all up. [...] when I wanna say I wanna see the A1 stack it will capture everything that that's inside a 1.1 a 1.2 and [A1] as a 1.0

> When the Vellum is full screen, I would like to be able to access up to 10 custom tools now let's talk more about the tool set. I would like you to first peek at [the] detail library repository, and look at how there are additional tools for color additional tools for selecting things copying [...] there's a bunch of them, but basically this would be a digital shelf. [...] I wanna be able to select things I wanna be able to group things I want to be able to copy and paste things I want to be able to underlay images inside the [vellum] sheet. I don't need the history. I don't need the animation features,

Five notes saved in the app the same day are in this round too: drag sheets to reorder a stack; no limit on how many sheets lie over each other; rescale a sheet from a typed length, once for a whole stack; a duplicate that serves as an underlay and keeps up with its original; and sheet kinds for reflected ceiling plans, sections and details.

## What was built

| You asked | What it does now |
|---|---|
| Several animations | Up to three 3-D views play at once, each on its own track |
| Redo, and a second row | **⋯ More**, a tab above the tools, pulls up Redo and every tool |
| ✓ after measuring | ✓ keeps the measurement in the drawing. Without it, the next measurement replaces it |
| Things on the paper scale with the view | Seven now do: the measurement, the track arrow, the wind arrow and its word, the leak rings, the names on lifted layers, text written on the paper, and the name on a missing picture |
| Snapshots as underlays | **Insert → Underlay** puts a picture on its own sheet under the one in use. A picked snip has an **Underlay** button too |
| Kind of drawing off the title | A title is the number and your own name. The kind (now also section, detail, RCP) is a tag in the Sheet panel |
| Renumber sheets | **Number** in the Sheet panel: A1, A1.1, A2… |
| See a stack | Say or type "show me the A1 stack", or tap it under **Sheets → See a stack**. A1, A1.1 and A1.2 stand close; A2 stands further off. Drag a sheet up or down; **By number** puts them back |
| No limit on layers | A stack takes any number of sheets, and **Lay over** offers every sheet |
| Rescale | Measure, tap **⇲**, type what it should be. The sheet, what lies with it and (ticked) the rest of that elevation all follow, and it says by what percent |
| Duplicate as an underlay | **⧉ Live copy** makes a sheet that shows the original as you draw it. Lay a sheet over it |
| Ten tools in full screen | Five beside the usual tools. In full screen, up to ten: yours, plus one empty place to add the next. Number keys 1 to 9, then 0 |

## How I read you

- **Titles:** a skating track still says so, because it changes what the sheet does.
- **Rescale** moves the drawing, not 3-D parts already built from it.
- **A live copy** follows its original. Bringing it in as a separate, editable copy ("bind") is not built.

## The CAD shelf: a proposal, not built yet

I read **Detail Library** and **Quick Detail**. The finished details are in the library; the CAD-type tools are in Quick Detail. Proposed for Vellum, in a new drawer of the toolchest, so any of them can be one of your ten:

| Step | Tools |
|---|---|
| 1 | **Select** (tap a line, or drag a box: left to right takes what is wholly inside, right to left whatever it touches), move, turn, resize; **Copy, Paste, Duplicate, Delete**; **Group, Ungroup** |
| 2 | **Colours** (black, red, blue and five more) and four **line weights** |
| 3 | **Text with an arrow**, **dimensions** (straight, aligned, angle), **hatches** |

Left out as you asked: scene history and replay, and animation. Pictures already sit under the lines on a sheet.

## Saved for later (not built)

**A viewport into another project.** A sheet in this project that opens another project: browse to the exact sheet, then either **bind** it (import a copy) or keep it **linked** (an X-ref). With it, detail projects of their own, for example CMU parapet details with many iterations, closed off and picked from; a development sheet of loose details; and a CMU block to use as an underlay for trying things.

## Questions

1. **The CAD shelf: what first?**
   - Step 1 only (suggested: you can try selecting on the iPad before more is added)
   - Steps 1 and 2
   - All three
2. **Paste onto another sheet** lands:
   - In the same place, so it lines up in a stack (suggested)
   - Where you tap
3. **"No limit on how many sheets"**: I took it as any number of sheets in one stack. Did you hit a limit somewhere else?
   - No, that is it
   - Yes: say which screen
