# Drawing on Vellum: convo v0.5

2026-12-22. Your nine notes on v0.5.0, copied as written, and what was built (v0.7.0).

> I need a pan feature, a zoom... can we implement that from make3d repo?
> On the desktop, I could use shift and control as well, pull from other 3d softwares.

**Built:** two fingers slide and pinch. Desktop: Shift, middle or right drag slides; Ctrl-drag or the wheel zooms. ⌖ goes back to the middle.

> Sheets should have a secondary way of changing opacity, as a button on the top menu, upper right corner.
>
> vellum when over other pieces will have the option to lock and overlay as well.
>
> I should be able to overlay 3d views.

**Built:** ◑ opens an opacity slider. 🔓 appears when the sheet lies over another; tap to lock, tap again to unlock. 3-D views overlay too, and the Pencil draws through them.

> Delete sheet - I like the warning, but also have one option that says, Delete, and don't remind me for 1 minute. (to facilitate multiple deletions)

**Built:** "Delete, and don't ask for 1 minute". Sheets only; deleting a project always asks.

> When clicking on the 3d view, there should be easy way of export to 3d format... DXF/ JSON/ some sort of open format?

**Built:** ⤓ on the 3-D view: DXF, GLB or JSON, of the version that view shows.

> I see paper has grid scales, I like that. But I also want to be able to stretch, reshape the viewer panel.
>
> When I'm not interacting with it, it should bake as an image, and resolution should shrink when it's off screen/ zoomed out to help deal with memory issues.
>
> Idea is that when not in use, it's just local cache, but when active, it's updating to the database at least every minute (to minimize lost files)

**Built:** drag ◢ to stretch any panel. A 3-D view becomes a picture 20 seconds after the last touch, smaller when zoomed out, and its large picture is dropped off screen. The database is updated at least once a minute while you work.

> for an elevation, there should be a way to pan as well. This is viewport E, but there should be a way to think of there being a model file within the layout (think CAD). This allows me to position the portion of the model exactly where I need it to be to trace it.

**Built:** ✥ moves and zooms the drawing inside its frame. Model and strokes move together, and so do sheets locked over it.

> I see saved to the database text... have it label as AUTOSAVE ON, have a green light when it's been able to save once every minute. If there's issues, then say LOCAL ONLY with a yellow. If there's large file size or complex warnings active, have it ISSUES with red button.

**Built:** as you describe. Tap the light for the reason.

> paper scale should be just defining grid size. But I want there to have a custom option to really allow me to zoom out. (up to a 100' grid)

**Built:** "Grid: one square is" 1" to 100', or Custom in feet or inches. It no longer resizes your drawing; the sheet zooms out when the squares need it.

> I would like there to be an option to rename the sheet name as well.
>
> I don't want there to be a 3d underlay for these views by default. I can turn it on. But when turning it on, I should be able to pan and adjust it.

**Built:** a Name box for every sheet and 3-D view. The model under plans and elevations is off, also on your existing sheets. 🧊 turns it on and opens the ✥ bar: **Model only** moves and zooms the model under your lines, **Both** moves everything.

## Questions

1. **3-D over a drawing:** a 3-D view is in perspective, so it lines up by eye. Do you want a flat (no perspective) 3-D view that matches the drawing in inches?
   - Answer:
2. **ISSUES:** it turns red at 60,000 points on one sheet, 400,000 in a project, or 1,500 parts. These are my guesses. Does it come on too early or too late for you?
   - Answer:
