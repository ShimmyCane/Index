/* Drawing on Vellum: what every tool shares: adding items (and counting them), the style of the next line, what is painted
   while a tool works, and exact sizes typed as you draw. Snapping is in tools/snapping.js.

   V.kit.put(app, sheet, 'Add a line', items, toolId)    one step of Undo, one use of the tool; gives the new records
   V.kit.change(app, 'Name', items, fields)              fields, or a function of the item
   V.kit.draft(g, items, hide)  V.kit.paint(app, 'name', fn)   shown while a tool works; fn(ctx) in screen pixels
   V.kit.style(app)  V.kit.keep(app, fields)             { color, weight, line, pattern, ... } kept on this device     */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const G = V.geo, kit = (V.kit = {});
  kit.BLUE = '#2456c7';

  // ---------- the style of what is made next ------------------------------------------------------------
  const START = { color: 'black', weight: 'w2', line: 'solid', dim: 'ortho', pattern: 'gypsum', angle: 0, snap: true, ortho: false, bold: false, caps: false,
    align: 'start', round: 'centre' };
  let own = null;
  kit.style = (app) => own || (own = Object.assign({}, START, app.ui.pref('draft', {})));
  kit.keep = (app, fields) => { own = Object.assign({}, kit.style(app), fields); app.ui.keep('draft', own); };
  const COLOURS = [['black', 'Black'], ['red', 'Red'], ['blue', 'Blue'], ['green', 'Green'], ['orange', 'Orange'], ['purple', 'Purple'], ['magenta', 'Pink'], ['grey', 'Grey']];
  const named = (list) => list.map(([id, name]) => ({ id, name }));
  kit.colours = COLOURS.map(([id, name]) => ({ id, name, color: V.items.COLORS[id] }));
  kit.weights = named([['w1', 'Thin'], ['w2', 'Regular'], ['w3', 'Bold'], ['w4', 'Heavy']]);
  // Dashes are in letter heights, so they suit the scale of the sheet.
  const LINES = { solid: null, hidden: [1.4, 0.8], centre: [5, 0.8, 1, 0.8], dotted: [0.25, 0.8] };
  kit.lines = named([['solid', 'Solid'], ['hidden', 'Hidden'], ['centre', 'Centre line'], ['dotted', 'Dotted']]);
  kit.dash = (sheet, line) => (LINES[line] ? LINES[line].map((n) => G.r4(n * kit.textHeight(sheet))) : undefined);
  kit.lineOf = (it) => (!it.dash ? 'solid' : it.dash.length === 4 ? 'centre' : it.dash[0] < it.dash[1] ? 'dotted' : 'hidden');
  // How high words are: what was chosen for this sheet, else what reads well on it.
  const heights = {};
  kit.textHeight = (sheet) => heights[sheet.id] || G.r4(sheet.window.w / 60);
  kit.setHeight = (sheet, h) => { if (h > 0) heights[sheet.id] = h; else delete heights[sheet.id]; };
  kit.look = (app, sheet) => { const s = kit.style(app); return { color: s.color, weight: s.weight, dash: kit.dash(sheet, s.line) }; };

  // ---------- adding, and changing ------------------------------------------------------------------------
  kit.used = (app, tool) => app.usage.count(`tool:${tool}`);
  kit.put = (app, sheet, name, items, tool, o) => app.doc.change(name, (tx) => {
    const have = tx.items(sheet.id), top = have.length ? have[have.length - 1].z || 0 : 0, low = have.length ? have[0].z || 0 : 0;
    const place = (it, i) => (it.kind === 'hatch' ? low - 1 - i : top + 1 + i);      // a hatch lies under the lines
    const whole = (it) => Object.fromEntries(Object.entries(it).filter(([, v]) => v !== undefined));
    const out = items.map((it, i) => tx.put('items', Object.assign({ id: V.uid('i'), z: place(it, i) }, whole(it), { sheet: sheet.id })));
    if (tool) kit.used(app, tool);
    return out;
  }, o);
  kit.change = (app, name, list, fields, o) => app.doc.change(name,
    (tx) => { for (const it of list) tx.patch('items', it.id, typeof fields === 'function' ? fields(it) : fields); }, o);

  // Where a point of the gesture's sheet is on the screen, also inside an open bubble (g.space).
  kit.at = (g, p) => {
    const q = g.space;
    return q ? [q.box.x + (p[0] - q.win.u0) * q.box.w / q.win.w, q.box.y + (p[1] - q.win.v0) * q.box.w / q.win.w] : g.app.board.toScreen(g.sheet, p[0], p[1]);
  };

  // ---------- painted over the table, by name -----------------------------------------------------------------
  kit.paint = (app, name, fn) => app.board.mark(fn || null, name);
  kit.draft = (g, list, hide) => {
    const { app, space, sheet } = g;
    if (list) app.board.draft(list, Object.assign({ sheet: sheet.id, hide: hide || [] }, space && { box: space.box, win: space.win })); else app.board.draft(null);
  };
  kit.clear = (app) => { app.board.draft(null); for (const n of ['draft', 'tool', 'snap', 'typed']) kit.paint(app, n, null); };
  // Words in a small dark tag beside a place on the screen.
  kit.tag = (c, [x, y], text) => {
    c.font = '600 14px system-ui, sans-serif'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + 14;
    c.fillStyle = 'rgba(45, 42, 38, .86)'; c.beginPath(); c.roundRect(x + 16, y + 14, w, 24, 6); c.fill(); c.fillStyle = '#fffefa'; c.fillText(text, x + 23, y + 27);
  };
  kit.dashed = (c, pts, closed) => {
    c.strokeStyle = kit.BLUE; c.lineWidth = 2; c.setLineDash([6, 4]); c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (closed) c.closePath();
    c.stroke(); c.setLineDash([]);
  };

  // ---------- a size typed while a tool is in hand ------------------------------------------------------------------------
  let typed = '';
  function show(app, at) {
    kit.paint(app, 'typed', !typed ? null : (c) => {
      const [x, y] = at || [c.canvas.clientWidth / 2, 70];
      c.font = '700 17px system-ui, sans-serif'; c.textBaseline = 'middle';
      const w = Math.max(90, c.measureText(typed).width + 28);
      c.fillStyle = '#ffe3a3'; c.strokeStyle = '#2d2a26'; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 18, y + 16, w, 34, 8); c.fill(); c.stroke();
      c.fillStyle = '#2d2a26'; c.fillText(`${typed}|`, x + 30, y + 34);
    });
  }
  // Takes the keys of a length. use(text) is called at Enter; true when it could be used. Returns true for a key it took.
  kit.typing = (app, e, use, at) => {
    if (e.ctrlKey || e.metaKey) return false;
    const first = /^[0-9.]$/.test(e.key), more = typed && /^['"x×*/ @<-]$/.test(e.key);
    if (first || more) typed += e.key;
    else if (!typed) return false;
    else if (e.key === 'Escape') typed = '';
    else if (e.key === 'Backspace') typed = typed.slice(0, -1);
    else if (e.key === 'Enter') { if (use(typed)) typed = ''; else app.toast('Type a length such as 4\'-6", or two such as 4\' x 8\'.'); }
    else return false;
    show(app, at);
    return true;
  };
  kit.forget = (app) => { typed = ''; show(app); };
  // Typed sizes are inches unless they say feet: 48, 48", 4', 4'-6 1/2", 4' x 8'. An angle may follow a length: 10' @ 45.
  kit.size = (text) => {
    const m = /^(.*?)(?:\s*[@<]\s*(-?\d+(?:\.\d+)?)\s*°?)?$/.exec(String(text).trim()), got = V.units.parseSize(m[1], 'in');
    return got && got[0] > 0 && (got[1] === null || got[1] > 0) ? { a: got[0], b: got[1], angle: m[2] === undefined ? null : Number(m[2]) } : null;
  };

  // ---------- the choices many tools offer ------------------------------------------------------------------------------------
  const set = (app, f) => (v) => kit.keep(app, { [f]: v });
  kit.option = (app, id) => {
    const s = kit.style(app);
    return {
      color: { kind: 'colour', id, name: 'Colour', value: s.color, choices: kit.colours, set: set(app, id) },
      weight: { kind: 'choice', id, name: 'Weight', value: s.weight, choices: kit.weights, set: set(app, id) },
      line: { kind: 'choice', id, name: 'Line', value: s.line, choices: kit.lines, set: set(app, id) },
      snap: { kind: 'toggle', id, name: 'Snap', icon: 'snap', value: s.snap, say: 'Points jump to ends, middles, corners and crossings.', set: set(app, id) },
      ortho: { kind: 'toggle', id, name: 'Square', icon: 'angle', value: s.ortho, say: 'Lines go only straight across or straight up.', set: set(app, id) },
    }[id];
  };
  kit.options = (app, ...ids) => ids.map((id) => kit.option(app, id));
  kit.heightOption = (app) => { const s = app.sheet();
    return s && s.window ? { kind: 'length', id: 'height', name: 'Letters', value: kit.textHeight(s), set: (v) => kit.setHeight(s, v) } : null; };

  const flip = (f) => (app) => kit.keep(app, { [f]: !kit.style(app)[f] });
  V.command({ id: 'item.snap', name: 'Snap', icon: 'snap', group: 'draft', keys: ['F3'], active: (app) => kit.style(app).snap, run: flip('snap'),
    help: 'Points jump to ends, middles, corners, centres and crossings, and say which they found. Hold Alt to go without it for a moment.' });
  V.command({ id: 'item.ortho', name: 'Square lines', short: 'Square', icon: 'angle', group: 'draft', keys: ['F8'], active: (app) => kit.style(app).ortho, run: flip('ortho'),
    help: 'Lines go only straight across or straight up. Hold Shift to turn it round for one line.' });
  // A tool is told when it is taken up and when it is put down. Another project ends whatever was being drawn.
  V.feature({ id: 'hands', start(app) {
    app.session.on('change', ({ now, was }) => {
      if (now.tool === was.tool) return;
      const [a, b] = [was.tool, now.tool].map(V.commands.tool);
      if (a && a.stop) a.stop(app);
      kit.clear(app);
      if (b && b.start) b.start(app);
    });
    app.board.el.addEventListener('pointerleave', () => { kit.paint(app, 'snap', null); if (app.session.get().tool === 'erase') kit.paint(app, 'tool', null); });
    app.doc.on('open', () => { own = null; const t = V.commands.tool(app.session.get().tool); if (t && t.stop) t.stop(app); kit.clear(app); });
  } });
})(window);
