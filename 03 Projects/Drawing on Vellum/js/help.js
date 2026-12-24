/* Drawing on Vellum: tutorial mode. A small ⓘ sits on each button and menu that is showing; tapping it says in plain
   words what that thing does, without pressing it. Turned on in ⚙️ and off from its own pill. Nothing here changes
   the drawing. TIPS is the whole list: [what it sits on, its name, what it does, only the first of them]. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // What each tool in the toolchest does, at more length than its card says.
  const TOOLS = {
    h2: 'A hard pencil. A very light line, for setting out before you commit.',
    hb: 'The everyday pencil line.',
    b2: 'A soft pencil: a dark, thick line.',
    red: 'The red pencil, the same as the Pencil button at the bottom.',
    fine: 'A thin, even pen line.',
    bold: 'A heavier pen line, for what is cut through in a section.',
    marker: 'A see-through grey for tone and shadow. It is not for lines.',
    tri: 'A drafting triangle. Draw roughly and you get a straight line, turned to the nearest 15° when it is close.',
    curve: 'A French curve. Draw a shaky curve and it comes out smooth.',
    scale: 'Drag along something to read its length. ✓ keeps it in the drawing; ⇲ rescales the sheet to a length you type.',
    rubber: 'The white eraser, the same as the Erase button: a touch takes a whole line.',
    shield: 'A thin steel plate with openings. It lays on the sheet: drag the metal to move it, ↻ turns it, ◢ sizes it, ✕ takes it off. Then use Erase: only what shows through an opening is rubbed out.',
    brush: 'Sweeps away the faint ghosts that rubbed-out lines leave behind.',
    select: 'Tap lines, or drag a box round them. Then move, turn or size them, or Copy, Paste, Duplicate, Group and Delete.',
    cpen: 'A pen in eight colours and four line weights. Style opens them.',
    text: 'Words with an arrow. Drag from the thing to where the words go. Tap words to change them.',
    dim: 'Dimension lines: Straight, Aligned or Angle. Follow the line of help at the top.',
    hatch: 'Fills an area with a material. Drag round it, or tap inside closed lines.',
    lens: 'For call-out bubbles. Tap inside a bubble and link a detail sheet to it; zoom into the bubble to see the detail there.',
  };

  const TIPS = [
    // ---------- the top bar
    ['header .home', 'Back', 'Goes back to the nursery home page.'],
    ['#invention', 'Project', 'Which project you are working in. Choose another one here.'],
    ['#addSheet', '＋ Sheet', 'Puts a new blank sheet on the table.'],
    ['#refresh', 'Refresh', 'Fetches the newest sheets and the AI’s work.'],
    ['#pill', 'Is my work saved?', 'Says where your work is: on this device only, saving, or saved in the database. Tap it for the reason.'],
    ['#panelToggle', 'Side panel', 'Shows or hides the panel on the side.'],
    // ---------- the bottom bar
    ['[data-tool="pencil"]', 'Pencil', 'The red pencil. Draw with an Apple Pencil or a mouse. A finger slides the table, unless ⚙️ lets a finger draw.'],
    ['[data-tool="hand"]', 'Move', 'Slides the table. Drag a sheet by its top bar. Pinch to zoom.'],
    ['[data-tool="erase"]', 'Erase', 'A touch takes a whole line and leaves a faint ghost. With the erasing shield laid down, it rubs only through the openings.'],
    ['#talk', 'Talk', 'Records your voice while you draw, so your words stay with the lines. Tap again to stop.'],
    ['#undoStroke', 'Undo', 'Takes back the last change. Redo is inside Tools.'],
    ['#fit', 'Fit', 'Shows every sheet. Tap again to see the whole table.'],
    ['#chestOpen', 'Tools', 'The toolchest: every pencil, pen, guide, eraser and CAD tool, with Insert and Redo. A tool from it shows here while it is in your hand.'],
    ['#myTools .slot.empty', 'Empty button', 'Tap to open the toolchest. Tools kept with “＋ Full screen” show here in full screen.'],
    ['#gear', 'Settings', 'Sign in, draw with a finger, Shade the back, Rain and Sag tests, the table, notes, the version log and this tutorial.'],
    // ---------- on a sheet
    ['#maxOpen', 'Full screen', 'Fills the screen with this sheet. Your own tool buttons show there.'],
    ['#animOpen', 'Animate', 'Makes this 3-D view move.'],
    ['#insideOpen, #maxInside', 'Move inside', 'Moves the drawing inside its frame, without moving the sheet.'],
    ['#lockOpen', 'Lock', 'Locks this sheet over the one under it, so they move together. Tap again to unlock.'],
    ['#flipOpen, #maxFlip', 'Turn back', 'Turns the sheet back to its front.'],
    ['#liftOpen, #maxLift', 'Lift the layers', 'Pulls a stack of sheets apart so you can see each one.'],
    ['#underOpen, #maxUnder', 'Model under', 'Shows the 3-D model behind this drawing, to trace or to check against.'],
    ['#fadeOpen, #maxFade', 'See through', 'Makes this sheet more or less see-through.'],
    ['#grip', 'Stretch', 'Drag to make this panel bigger or smaller.'],
    ['#maxLayers button', 'Layer', 'Chooses which sheet of the stack you draw on.', true],
    ['#maxClose', 'Close', 'Back to the table.'],
    ['#shades button', 'Shading colour', 'Colours for shading on the back. Shading never changes your lines.', true],
    ['#flipDone', 'Flip back', 'Turns the sheet to its front again.'],
    ['#liftBy', 'How far', 'How far apart the sheets are lifted.'],
    ['#liftSort', 'By number', 'Puts the lifted sheets back in number order.'],
    ['#liftDone', 'Lay flat', 'Puts the stack down again.'],
    ['#testFold', 'Options', 'Shows or hides the settings of this test.'],
    ['#testOff', 'Remove', 'Takes the test off the drawing. Your lines are not changed.'],
    ['#insideDone', 'Done', 'Finishes moving the drawing in its frame.'],
    ['#measureOk', 'Keep', 'Keeps this measurement in the drawing as a dimension line.'],
    ['#measureScale', 'Rescale', 'Type how long this really is, and the sheet is rescaled to match.'],
    // ---------- the toolchest
    ['#insertOpen', 'Insert', 'Adds a photo, a pasted picture, a sketch detail or a 3-D splat.'],
    ['#redoStroke', 'Redo', 'Puts back what Undo took back.'],
    ['#chestClose', 'Close', 'Shuts the toolchest.'],
    ['#chest [data-drawer="Leads"]', 'Leads', 'Pencils, hard to soft, and the red pencil.'],
    ['#chest [data-drawer="Pens"]', 'Pens', 'Ink pens and the grey marker.'],
    ['#chest [data-drawer="Guides"]', 'Guides', 'The triangle, the French curve and the scale.'],
    ['#chest [data-drawer="Erasers"]', 'Erasers', 'The white eraser, the erasing shield and the dusting brush.'],
    ['#chest [data-drawer="CAD"]', 'CAD', 'Select, colour pen, text, dimension, hatch and lens.'],
    ['#chest [data-drawer="Sheets"]', 'Sheets', 'What the sheet in use is made of, and lifting a stack apart.'],
    ...Object.keys(TOOLS).map((id) => [`#chest [data-pick="${id}"], #myTools [data-own="${id}"]`, '', TOOLS[id]]),
    ['#chest [data-keep]', '＋ Full screen', 'Keeps this tool as a button for full screen. Up to ten.', true],
    ['#chest [data-paper]', 'Paper', 'Vellum, Mylar or trace. Only the look of the sheet changes.', true],
    ['#chest [data-act="lift"]', 'Lift the layers', 'Pulls a stack of sheets apart so you can see each one.'],
    // ---------- Insert, and a picture that is picked
    ['#insertPhoto', 'Photo or picture', 'Chooses a picture from this device.'],
    ['#insertPaste', 'Paste', 'Puts down the picture you copied, such as a screen snip.'],
    ['#insertDetail', 'Sketch detail', 'Picks a drawing from the detail library.'],
    ['#insertSplat', 'Splat', 'Adds a 3-D splat to look round.'],
    ['#insertUnder', 'Underlay', 'A picture under this sheet, to draw over.'],
    ['#pickWidth', 'Width', 'How wide the picture is in real life.'],
    ['#pickFade', 'See through', 'Makes the picture more or less see-through.'],
    ['#pickBack', 'To back', 'Sends the picture behind the others.'],
    ['#pickFront', 'To front', 'Brings the picture in front of the others.'],
    ['#pickTurn', 'Turn', 'Turns it round.'],
    ['#pickUnder', 'Underlay', 'Moves the picture to its own sheet under this one.'],
    ['#pickRemove', 'Remove', 'Takes the picture off the sheet.'],
    ['#pickDone', 'Done', 'Puts the picture down.'],
    // ---------- the CAD bar
    ['#cadActs [data-cad="copy"]', 'Copy', 'Remembers what is picked, to paste it.'],
    ['#cadActs [data-cad="paste"]', 'Paste', 'Puts a copy of what you copied on this sheet.'],
    ['#cadActs [data-cad="double"]', 'Duplicate', 'Makes a second one right beside it.'],
    ['#cadActs [data-cad="group"]', 'Group', 'Keeps the picked lines together, so one tap picks them all. Again to separate.'],
    ['#cadActs [data-cad="words"]', 'Words', 'Changes the words of this note.'],
    ['#cadActs [data-cad="delete"]', 'Delete', 'Removes what is picked. Undo brings it back.'],
    ['#cadModes [data-mode="ortho"]', 'Straight', 'Measures straight across or straight up.'],
    ['#cadModes [data-mode="aligned"]', 'Aligned', 'Measures along a slanted line.'],
    ['#cadModes [data-mode="angular"]', 'Angle', 'Measures the angle at a corner.'],
    ['#cadPattern', 'Material', 'The hatch pattern: wood, masonry and so on.'],
    ['#cadBar [data-cad="style"]', 'Style', 'Opens the colours and line weights.'],
    ['#cadSheet', 'Show here', 'Which detail sheet shows inside this bubble.'],
    ['#cadLink [data-lens="link"]', 'Link', 'Ties that sheet to the bubble.'],
    ['#cadLink [data-lens="make"]', 'New detail sheet', 'Makes a small sheet for this bubble, to draw the detail on.'],
    ['#cadLens [data-lens="open"]', 'Open', 'Goes to the detail sheet.'],
    ['#cadLens [data-lens="stack"]', 'Stack', 'Shows this sheet and its details together.'],
    ['#cadLens [data-lens="unlink"]', 'Unlink', 'Unties the detail from the bubble. The sheet is kept.'],
    ['#cadBack [data-lens="back"]', 'Back to the bubble', 'Goes to the drawing this detail belongs to.'],
    ['#cadDone', 'Done', 'Puts the tool down and takes up the pencil.'],
    // ---------- the side panel
    ['[data-help="projects"] > .panelHead', 'Projects', 'Name, start, archive or delete a project. Each project has its own sheets.'],
    ['#renameProject', 'Rename', 'Gives the project the name typed above.'],
    ['#newProject', 'New project', 'Starts an empty project.'],
    ['#archiveProject', 'Archive', 'Puts the project away. It can be brought back.'],
    ['#deleteProject', 'Delete project', 'Removes the project. It asks first.'],
    ['[data-help="sheets"] > .panelHead', 'Sheets', 'Every sheet, in number order. A sheet set in from the left stacks on the one above it.'],
    ['#addView', '3-D view', 'Adds a sheet that shows the model in 3-D.'],
    ['#foldOthers', 'Fold others', 'Rolls up every sheet but the one in use.'],
    ['#unfoldAll', 'Unfold all', 'Opens every sheet again.'],
    ['#stagger', 'Stagger', 'Lays the sheets overlapping, so each one’s edge shows.'],
    ['#spread', 'Spread', 'Lays the sheets side by side.'],
    ['#layBase', 'Lay over', 'Choose the sheet to lay this one on, then press Lay over.'],
    ['#liftOff', 'Lift off', 'Takes this sheet off the one it lies on.'],
    ['#sheetList li button:first-child', 'A sheet', 'Tap to go to it. Set in from the left: it lies on the sheet above, is numbered under it (A1.2 under A1), or is drawn in a bubble on it.', true],
    ['#sheetList li button:nth-child(2)', 'Fold', 'Rolls the sheet up, or opens it.', true],
    ['#sheetList li button:nth-child(3)', 'See through', 'Makes that sheet see-through.', true],
    ['#stackList button', 'See a stack', 'Shows every sheet under one number, laid over each other.', true],
    ['#archiveSheet', 'Archive sheet', 'Puts the sheet away. It can be brought back.'],
    ['#deleteSheet', 'Delete sheet', 'Removes the sheet. It asks first.'],
    ['[data-help="sheet"] > .panelHead', 'The sheet in use', 'Everything about the sheet you are working on.'],
    ['#number', 'Number', 'Like A1.2. Sheets under one number make a stack: the A1 stack is A1, A1.1 and A1.2.'],
    ['#rename', 'Name', 'A name for this sheet, if you want one.'],
    ['#define', 'Kind of drawing', 'Plan, elevation, section and so on. It helps the AI build the model. It is not shown in the title.'],
    ['#liveCopy', 'Live copy', 'A second sheet that shows this one underneath, changing as you draw.'],
    ['#underlay', 'Model under', 'Shows the 3-D model behind this drawing.'],
    ['#newPlanCut', 'Plan cut', 'A new sheet with the model cut 4 ft above the ground, seen from above.'],
    ['#newSection', 'Section', 'A new sheet with the model sliced through the middle.'],
    ['#look', 'Looking', 'Which way this elevation or section faces.'],
    ['#cutAt', 'Cut', 'Where the model is sliced. Type a length, or slide. A bare number is feet.'],
    ['#cutOff', 'No cut', 'Shows the whole model again.'],
    ['#cutSlide', 'Move the cut', 'Slide to move the slice through the model.'],
    ['#cutDepth', 'View depth', 'How far past the cut you can still see. Blank shows everything.'],
    ['#redProps', 'Proposals in red', 'Marks what you have not accepted yet. Off, everything has its own colour.'],
    ['#printOpen', 'Import PDF', 'A PDF becomes a stack of prints on the table.'],
    ['#insertPdf', 'PDF prints', 'A PDF becomes a stack of prints on the table.'],
    ['#insertDropbox', 'PDF from Dropbox', 'Pick a PDF in your Dropbox; it becomes a stack of prints, like Import PDF.'],
    ['#printDropbox', 'From Dropbox', 'Pick a PDF in your Dropbox; it becomes a stack of prints, like Import PDF.'],
    ['#printSlide', 'Flip through', 'Slide to flip the pages. ◀ ▶ go one at a time.'],
    ['#printSnip', 'Snip', 'Drag a box around a detail; it goes on the table on its own.'],
    ['#printTrace', 'Trace', 'Lays trace over this page to mark it up. It shows only with this page.'],
    ['#printPull', 'Pull page', 'Puts a copy of this page on a sheet of its own.'],
    ['#printScale', 'Page scale', 'The scale the page was printed at, so lines read true lengths.'],
    ['#paper', 'Paper', 'Vellum, Mylar or trace. Only the look changes.'],
    ['#liftSheets', 'Lift the layers', 'Pulls a stack apart so you can see each sheet.'],
    ['#grid', 'Grid', 'How long one square of the grid is in real life.'],
    ['#note', 'What you want', 'Say in words what the drawing is and what you want from it.'],
    ['#record', 'Record', 'Records your voice for this sheet. The same as Talk.'],
    ['[data-help="together"] > .panelHead', 'Work together', 'Hands your drawings to an AI and brings its changes back.'],
    ['#copy', 'Copy for AI', 'Copies the sheets and your words as one message for an AI chat.'],
    ['#replyBox', 'Paste the reply', 'Paste the AI’s answer here.'],
    ['#applyReply', 'Show as proposals', 'Shows the AI’s changes to the model. Nothing changes until you accept.'],
    ['#send', 'Send to the database', 'Saves the sheets where the AI can read them. You need to be signed in.'],
    ['[data-help="proposals"] > .panelHead', 'Proposals', 'Changes to the model that wait for your yes or no.'],
    ['#acceptAll', 'Accept all', 'Takes every waiting change.'],
    ['[data-help="versions"] > .panelHead', '3-D versions', 'Each accepted change to the 3-D model, kept. It tracks the model, not your sheets.'],
    ['#revisions button.rev', 'A version', 'Tap to see the model as it was then. 📌 keeps it in a view of its own.', true],
    ['#allVersions', 'Show all', 'Lists every version, or just the last five.'],
    ['#back', 'Back to now', 'Returns the model to the latest version.'],
    ['#undoModel', 'Undo last accept', 'Takes back the last change to the model.'],
    // ---------- settings
    ['#closeDrawer', 'Close', 'Shuts Settings.'],
    ['#signIn button', 'Sign in', 'Signs in, so sheets are saved in the database.'],
    ['#check', 'Check the database', 'Tests that saving works.'],
    ['#signOut', 'Sign out', 'Signs out. Your work stays on this device.'],
    ['#finger', 'Draw with a finger', 'For when there is no Apple Pencil. Then a finger draws, and two fingers slide the table.'],
    ['#flipSheet', 'Shade the back', 'Turns the sheet in use over, to colour behind the lines.'],
    ['#testRain', 'Rain test', 'Rains on the drawing and shows where water would get in. A sketch, not an engineer’s answer.'],
    ['#testSag', 'Sag test', 'Shows how far a strip of a material would bend. A sketch, not an engineer’s answer.'],
    ['#surfaces button', 'The table', 'What the table is covered with.', true],
    ['#feedback', 'Notes', 'What should be better. Saved notes are read at the next round of work.'],
    ['#showDone', 'Done notes', 'Also lists the notes already dealt with.'],
    ['#openOld', 'V0.12', 'The version before the big table, on the same projects.'],
    ['#openIdeas', 'Ideas', 'Sketches of ideas to choose from.'],
    ['#keysOpen', 'Keyboard shortcuts', 'Every command and its key. You can change them and save your own set.'],
    ['#keysUse', 'Profile', 'Which set of keys this device uses.'],
    ['#keysName', 'Profile name', 'The name of this set of keys.'],
    ['#keysNew', 'New profile', 'A copy of the set in use, to change freely.'],
    ['#keysDrop', 'Delete profile', 'Takes this set off this device.'],
    ['#keysList .keyRow', 'A command', 'Tap it, then press the key you want. Esc cancels; Backspace takes the key away.', true],
    ['#keysStandard', 'Standard keys', 'Puts this set back to the keys it started with.'],
    ['#keysSave', 'Save to database', 'Keeps this set in the database, for your other devices.'],
    ['#keysDefault', 'For a new device', 'A device that has not chosen its own yet starts with this set.'],
    ['#keysGet', 'Get from database', 'Brings the saved sets to this device.'],
    ['#keysClose', 'Close', 'Shuts the list of shortcuts.'],
    ['#startOver', 'Start over', 'Removes what is kept on this device. It asks first. The database is not touched.'],
  ];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // geo: { get(), set(on), extra() -> [{ x, y, name, text }] for what is drawn on the board }
  V.createHelp = function (geo) {
    const doc = root.document;
    const el = (tag, props, ...kids) => { const e = doc.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
    const layer = el('div', { id: 'helpLayer' });
    const ring = el('div', { id: 'helpRing', hidden: true });
    const title = el('b', {}), words = el('p', {});
    const card = el('div', { id: 'helpCard', hidden: true }, title, words, el('button', { type: 'button', id: 'helpGot', className: 'go', textContent: 'Got it' }));
    card.setAttribute('role', 'dialog');
    const pill = el('button', { type: 'button', id: 'helpPill', hidden: true, textContent: 'ⓘ Tutorial on · turn off' });
    doc.body.append(ring, layer, card, pill);
    let timer = null, drawn = '', open = null;
    const mine = (t) => t && t.closest && t.closest('#helpLayer, #helpCard, #helpPill');

    // What is showing now, and not under something else.
    function targets() {
      const found = [], used = new Set(), W = root.innerWidth, H = root.innerHeight;
      for (const [sel, name, text, once] of TIPS) {
        for (const t of doc.querySelectorAll(sel)) {
          if (used.has(t)) continue;
          // a tick box is small: its words are what is pointed at
          const box = t.type === 'checkbox' && t.closest('label') ? t.closest('label') : t, r = box.getBoundingClientRect();
          if (r.width < 8 || r.height < 8 || r.right < 8 || r.bottom < 8 || r.left > W - 8 || r.top > H - 8) continue;
          const top = doc.elementsFromPoint(clamp(r.left + r.width / 2, 1, W - 1), clamp(r.top + r.height / 2, 1, H - 1)).find((n) => !mine(n) && n !== ring);
          if (!top || !(box === top || box.contains(top))) continue;
          used.add(t);
          const tool = t.dataset.pick || t.dataset.own;
          found.push({ x: clamp(r.right - 8, 18, W - 18), y: clamp(r.top + 6, 18, H - 18), name: name || (tool && V.tools.TOOLS[tool].name) || '', text, rect: r });
          if (once) break;
        }
      }
      for (const e of geo.extra()) {
        const under = doc.elementsFromPoint(e.x, e.y).find((n) => !mine(n) && n !== ring);
        if (under && under.id === 'board') found.push(e);
      }
      return found;
    }
    function close() { open = null; card.hidden = ring.hidden = true; }
    function show(t) {
      open = t.name;
      title.textContent = t.name;
      words.textContent = t.text;
      card.hidden = false;
      const W = root.innerWidth, H = root.innerHeight, w = card.offsetWidth, h = card.offsetHeight;
      const below = t.y + 22, above = t.y - 22 - h;
      card.style.left = `${clamp(t.x - w / 2, 8, Math.max(8, W - w - 8))}px`;
      card.style.top = `${clamp(below + h < H - 8 || above < 8 ? below : above, 8, Math.max(8, H - h - 8))}px`;
      ring.hidden = !t.rect;
      if (t.rect) Object.assign(ring.style, { left: `${t.rect.left - 3}px`, top: `${t.rect.top - 3}px`, width: `${t.rect.width + 6}px`, height: `${t.rect.height + 6}px` });
    }
    // Put the ⓘs where things are now. Nothing is rebuilt while nothing has moved, so a tap is never lost.
    function place() {
      const bar = doc.querySelector('#toolRows').getBoundingClientRect();
      if (bar.height) pill.style.bottom = `${Math.round(root.innerHeight - bar.top + 4)}px`;      // just above the bottom bar
      const list = targets(), key = list.map((t) => `${t.name}|${Math.round(t.x)}|${Math.round(t.y)}`).join();
      if (key === drawn) return;
      drawn = key;
      layer.replaceChildren(...list.map((t) => {
        const b = el('button', { type: 'button', className: 'helpI' }, el('span', { textContent: 'i' }));
        b.setAttribute('aria-label', `What is ${t.name}?`);
        b.style.left = `${t.x}px`;
        b.style.top = `${t.y}px`;
        b.addEventListener('click', () => show(t));
        return b;
      }));
      if (open !== null && !list.some((t) => t.name === open)) close();
    }
    function set(on) {
      geo.set(on);
      pill.hidden = !on;
      if (timer) root.clearInterval(timer);
      timer = on ? root.setInterval(place, 300) : null;
      drawn = '';
      if (on) place(); else { close(); layer.replaceChildren(); }
    }
    pill.addEventListener('click', () => { set(false); const box = doc.querySelector('#tutorial'); if (box) box.checked = false; });
    card.querySelector('#helpGot').addEventListener('click', close);
    // A tap on an ⓘ or its card shuts nothing else (the toolchest closes on a tap outside it).
    root.addEventListener('pointerdown', (e) => { if (mine(e.target)) e.stopPropagation(); else if (open !== null) close(); }, true);
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open !== null) { e.stopPropagation(); close(); } }, true);
    for (const type of ['resize', 'scroll', 'click']) root.addEventListener(type, () => { if (timer) root.setTimeout(place, 40); }, true);
    return { set, on: () => !!timer, place, close };
  };
  V.help = { TIPS, TOOLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
