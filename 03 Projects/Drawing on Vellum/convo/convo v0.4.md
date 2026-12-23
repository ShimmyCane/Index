# Drawing on Vellum: convo v0.4

2026-12-22. Your notes from the first test (v0.5.0), copied as written.

> It looks good, I've done my first test, Rabbit Skates.
> Can you generate the 3d view for me.
> Is there a way for the 3d view panel to refresh model from the database... I suppose we should have a running list of changes (last 5 undos). It should show the latest, and any version that we like should be pinned. So each 3d view is static (2d graphic supported by a  pinned view), with the option to move forward step by step (the database will need to be robust enough to handle quite a few iterations).

> Show open notes as well.

> When I click on each vellum sheet, I should have the option (upper right corner) to maximize to really go into detail there. Should also work when overlaid ontop of another.

## Built from this (v0.6.0)

- **3-D of Rabbit Skates:** version 1 is the first build. Version 2 follows your corrections: one blade, floppy ears, all six sheets.
- **3-D views:** ⟳ reads the database, ◀ ▶ step through versions, 📌 keeps a view on one. The Versions panel shows the last 5.
- **Notes:** open notes are listed, with done ones behind a tick box.
- **Maximize:** ⤢ at the upper right of a sheet, a stack or a 3-D view.

## Questions

1. **The V or W on sheet D:** I read it as the zigzag support between the sole and the blade. Is that right, or is it the shape of the blade itself?
   - Answer:
2. **Pins after an undo:** a pin follows the version number. If you undo version 3 and accept something else, version 3 is now the new one. Should a pin keep the old parts instead?
   - Answer:
3. **Notes:** the list shows notes from every project together. Should it show only the open project's?
   - Answer:
