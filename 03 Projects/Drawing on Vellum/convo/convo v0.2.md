# Drawing on Vellum: convo v0.2

2026-12-22. Your words are copied exactly, typing and dictation included. My reading is underneath each.

## Your answers to v0.1

> ANSWERS to Drawing on Vellum: convo v0.1
>
> 1. Objects or geometry
>    - Answer: Objects (walls, openings, floors) in the database, free drawing on the vellum, and a stroke stays a sketch until it is recognised
>
> 2. First build
>    - Answer: Drawing changes the model: one room with a plan, elevation, section and 3-D view on a small board
>
> 3. Who reads the strokes
>    - Answer: Not sure yet
>    - In my words: Each album drawing will come with a possible recording and by communicating your needs for Jason will be good enough for the computer to then review the sketches and build it in 3-D
>
> 4. Drawing device
>    - Answer: iPad and Apple Pencil first
>
> 5. Software
>    - Answer: Plain HTML and JavaScript reusing both repos, Supabase for storage, and a CAD kernel only when curves or booleans need it
>    - In my words: The idea is that I will have the AI work on creating the three model on the back end and have the 3-D viewer. You know press the button to refresh and so it will keep the views update the model.
>
> 6. Your existing work
>    - Answer: No, start clean

**How I read it:** objects in the database, strokes stay sketches until recognised, iPad and Apple Pencil first, plain HTML and JavaScript with Supabase, an AI building the 3-D model behind a Refresh button, and a clean start. "Jason" read as JSON.

## A change of direction

> All right, I think you're doing something very interesting. I get why you think I want to make this a architectural building that's fine that's good but I would like to take a break on that and instead Phil something more interesting maybe it is stationary bicycle right or maybe it is a little model of a birdfeeder something like that it's more about innovation invention than doing capital a architecture.

**How I read it:** no architecture for now. Invent small things. The room test is kept in commit `2d67e1d`.

## What this is for

> The purpose of this is to create something to test with not necessarily for you to actually do the full rather for us to collaborate together it will be a process of every balance sheet has a letter like a BCDE or A1 B1 C one and keep going and then from there I will say hey this is a plan. This is an elevation so each she will have some definition. Hopefully they can be extracted directly from the JSOF from recorded information and then I should be able to update the 3-D model so can you create an MVP for me to test this all out?

**How I read it:** a test bench for working together, not a finished product. "Every balance sheet" and "each she" read as *every sheet* and *each sheet*; "JSOF" as JSON.

- Every sheet has a letter: A, B, C… and after Z, A1, B1.
- You say what each one is: "this is a plan", "this is an elevation". Typing or picking works too.
- The letter, the definition and your words travel in the JSON with the strokes.
- The AI proposes changes to the 3-D model from that; you accept them.

## Built from this (v0.3.0)

`index.html` in this folder. How to test is at the top of `schematic.md`.

## Questions for the next round

Answer under each one, after trying it.

1. **Letters:** A, B, C now, then A1, B1 after Z. Or should it start at A1, B1, C1?
   - Answer:
2. **Other sheet words:** plan, elevation (front or side) and sketch are understood. A "section" is kept as a sketch for now. What else do you call a sheet?
   - Answer:
3. **First test:** which small invention do you want to draw first?
   - Answer:
4. **Database:** may I create the five `vl_` tables in the Architecture project, so sheets go to the database and Refresh brings back the model? My request got no answer, so nothing was created.
   - Answer:
