# Drawing on Vellum: convo v0.8

2026-12-23. Animations on the board, and special track sheets (v1.3.0).

> I had requested that the animations operate in the same panel so it's not a full screen thing should I select full screen, but I would like to be able to have quick animations on the board

> Oh interesting for the rabbit skates you defaulted in including multiple animation paths from other drawings. I think that is a little bit nonsensical. We should really have special boards that get baked into drawings not all boards will be baked into a drawing. I will say, though maybe you can create three more figure drawings as well and make each kind of incrementally more iterative and more interesting.

> I don't think you need to merge this right because if you went to the database, I should be able to see it directly

## What was built

| You asked | What it does now |
|---|---|
| Quick animations on the board | 🎬 plays inside the 3-D view's own frame. It moves and zooms with the board, and you can draw on another sheet while it plays. Tap the view for its controls: track, pause, ◎ follow, ✕, and a slider |
| Full screen only when you choose it | ⤢ on that view fills the screen and adds Stop, zoom and the versions to compare. Close goes back to the frame, still playing |
| Special boards, not every drawing | Only a **skating track** sheet is offered as a path. In the Sheet panel choose **Skating track**, or say "this is a skating track". Its name bar says so, and a small arrow shows the start and the direction |
| Three more figures | In Rabbit Skates, to the right of the big 3-D view: **M · Serpentine** (three lobes in a row), **N · Clover** (four lobes round a middle), **O · Rosette** (six lobes, each with a loop inside) |

## Good to know

- **The three figures are already in the database**, so they show on the live page now. The live page (1.2.0) still plays full screen and lists every drawing until 1.3.0 is merged.
- **Each 3-D view remembers its own track.** One animation plays at a time.
- **A track is not a part.** It is not sent to the AI.
- **A longer track takes longer.** The skater keeps the same speed instead of rushing.
- **＋ New track…** at the end of the list adds a blank track sheet to draw on. A small drawing is enlarged so the skater fits.
- **Fixed on the way:** the birdfeeder and bike examples played skates. Now the birds come and the pedals turn.

## Questions

1. **Your own figure 8 on sheet G:** should it be a track? I left it as it was, so it is not in the list now.
   - Yes, make it a track (suggested)
   - No, the built-in figure 8 is enough
2. **Several animations at once** on the board?
   - One at a time (suggested: it stays quick on the iPad)
   - Two or more
