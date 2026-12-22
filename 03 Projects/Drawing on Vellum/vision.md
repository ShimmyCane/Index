# Drawing on Vellum: the brief

Copied from the chat on 2026-12-22. Headings, tables and lists were restored; the words are unchanged. Do not rewrite this file. Decisions go in `schematic.md` and `convo/`.

---

So the idea that I'm imagining is being able to invent and draw all in the same space, but have different components be linked to the database so that we can have easy 3-D generation directly in the platform. The purpose would be to be able to have a infinite board and be able to drop off sheets and some of the sheets are going to be linked to 3-D views some of the sheets are going to be linked to 2-D plans and the idea is then everything will be individually saved to the database and they'll be saved and displayed as low rest versions until you zoom in and while there's a delay, and there's a lie, it is acceptable as long as there is proper scaling in terms of detail and quality of information

Start_project drawing on Vellum

Please also see the above schematic. Do all of this inside the indexes nursery take a look at what I have already created in terms of 2-D from quick detail and in terms of 3-D from make 3-D repos

---

I would develop this as a Vellum Design Environment — a spatial design workspace where the 3D model and 2D drawings are not separate deliverables, but different ways of interacting with the same evolving design.

The central idea:

**You don't draw a plan to represent a model. You draw a plan to change a model.**

And equally, you don't have to build a complete 3D model before you can start drawing.

Let's break it into a system architecture.

## 1. The conceptual schematic

```
                     DESIGN DATABASE
   Shared geometry · objects · constraints · relationships · revisions

        3D MODEL                                  2D DRAWINGS
   Live spatial geometry                  Plans · sections · elevations

                  BIDIRECTIONAL TRANSLATION
   Drawing changes update geometry; geometry changes update drawings.

                     AI DESIGN ASSISTANT
   Interprets sketches, proposes geometry, detects conflicts,
   explains changes and executes edits.
```

## 2. The workspace itself

I envision a large-screen interface with four important areas.

| Area | Function |
|---|---|
| Main viewport | Live 3D model, freely navigable |
| Drawing workspace | Plans, elevations, sections and vellum overlays |
| Object/layer panel | Geometry, components, visibility and hierarchy |
| AI command panel | Natural language, sketch interpretation and model operations |

One important feature: the viewport should be fluid.

At different zoom levels, the environment should behave differently:

* Far away: simplified massing and spatial relationships.
* Medium distance: walls, openings, floors and major components.
* Close up: detailed geometry, dimensions and construction elements.
* Drawing mode: a selected plane becomes a 2D drawing surface.

You should be able to move between these without switching applications.

## 3. The vellum mechanism

This is the heart of the concept.

I would make vellum a first-class object in the application.

Each vellum sheet has:

* A spatial position.
* A drawing plane.
* A scale.
* A reference view.
* A collection of strokes and annotations.
* A relationship to the model revision from which it originated.

For example:

**Sheet 001 — Ground Floor Plan**

You create a vellum sheet over the current ground-floor view.

You draw:

* A new partition.
* A doorway.
* An enlarged room.
* A relocated stair.

The AI interprets these strokes and proposes actual geometry.

You then have three choices:

* Accept: update the model.
* Refine: modify the interpretation.
* Keep as sketch: preserve the vellum without changing geometry.

This distinction is important. You don't want every accidental pencil stroke to become a wall.

## 4. The underlying technical architecture

Here is where I would be careful about implementation.

I would NOT make the AI responsible for maintaining the 3D model directly. That will become unreliable as complexity increases.

Instead, use a structured geometry database as the source of truth.

```
USER INTERACTION
Draw · Select · Move · Describe · Annotate
        |
INTERPRETATION ENGINE
Stroke recognition · Spatial reasoning · AI suggestions · Constraints
        |
DESIGN OPERATION LAYER
Explicit, structured changes to the model
        |
CANONICAL MODEL DATABASE
Objects · coordinates · constraints · dependencies · version history
        |
3D renderer        2D renderer        Revision engine
```

**The critical distinction: operations, not drawings**

Suppose you draw a wall 12 feet long.

The AI shouldn't simply add a mesh to the scene.

It should generate a structured operation:

```json
{
  "operation": "create_wall",
  "start": [0, 0, 0],
  "end": [12, 0, 0],
  "height": 9,
  "thickness": 0.5,
  "source": "vellum_001",
  "status": "proposed"
}
```

The geometry engine then creates the wall.

This means the system can:

* Rebuild the model.
* Generate elevations.
* Generate sections.
* Update dimensions.
* Track revisions.
* Undo changes.
* Explain exactly what changed.

It also means you can eventually have different AI models interpret drawings without giving them direct control over the underlying geometry.

## 5. The most interesting part: revision history

I would make revisions visual rather than simply storing file versions.

**Design evolution**

* Initial massing: Initial spatial concept.
* Plan 001: First vellum drawing introduces internal partitions.
* Elevation 001: New openings and facade proportions.
* Plan 002: Revised layout feeds back into the model.

The interesting interaction would be selecting any revision and comparing its consequences in 3D.

You could even branch the design:

* Option A: wider corridor.
* Option B: larger rooms.
* Option C: different stair configuration.

All three branches retain their own history.

## 6. How I would actually build the first version

I would resist building the entire environment immediately. The hardest technical question is whether 2D changes can reliably modify 3D geometry.

That's the experiment worth proving first.

**One room, one model, three drawing views.**

| Feature | First implementation |
|---|---|
| 3D environment | One simple room |
| Drawing views | Plan, elevation, section |
| Vellum | Transparent drawing layer |
| Input | Mouse initially, pen later |
| AI | Interpret lines as walls and openings |
| Geometry | Create and modify 3D objects |
| Revisions | Save and compare versions |

**Prototype workflow**

* Create a room in 3D.
* Generate its floor plan.
* Draw a new wall on the plan.
* Ask AI to interpret the drawing.
* Accept the proposed change.
* Watch the 3D room update.
* Switch to elevation.
* Draw a window.
* Update the 3D model again.

If this works reliably, you've proven the fundamental concept.

## 7. Suggested software architecture

I'd investigate these components:

| Component | Candidate technology |
|---|---|
| Application | React / TypeScript |
| 3D viewport | Three.js |
| 2D drawing | SVG or Canvas |
| Geometry kernel | OpenCascade |
| Data storage | JSON initially, SQLite later |
| AI interpretation | Vision-capable LLM |
| Revision control | Operation history + snapshots |

One technical warning: Three.js is excellent for rendering, but it isn't a complete parametric CAD system. OpenCascade or a comparable geometry kernel becomes important when you need reliable solids, Boolean operations, sections and precise geometry.

## 8. The bigger vision

I think there are actually three levels of this product.

**Level 1 — Interactive modeling.** Draw and see geometry appear in 3D.

**Level 2 — Fluid design.** Draw, trace, revise and move between representations.

**Level 3 — Collaborative intelligence.** AI understands design intent, maintains relationships and helps explore alternatives.

At Level 3, you aren't really operating CAD software anymore.

You're having a design conversation with a spatial environment.

## One question I want to explore with you

There are two fundamentally different ways to approach the underlying model:

**A. Object-based design:** Walls, floors, doors, windows and other recognizable objects. The AI understands architectural components.

**B. Geometry-based design:** Everything starts as points, lines, surfaces and solids. The AI interprets the relationships and gradually develops objects.

My instinct is to start with B's flexibility but build toward A's intelligence.

Which direction feels closer to what you're imagining? This decision will have a major impact on the database and geometry architecture.
