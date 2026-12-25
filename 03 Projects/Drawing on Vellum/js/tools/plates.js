/* Drawing on Vellum: what is laid on the paper to work with: the erasing shield, a triangle, a French curve; and the brush
   that dusts off what the eraser leaves. A plate is laid by its button and taken away by the same button or its cross. It is
   moved by dragging it, and turned and sized by its handles. A pen that starts at an edge follows it (tools/pens.js); the
   eraser rubs out only through the openings of a shield (tools/eraser.js). Plates are not part of the drawing: not saved. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, P = V.platework, OUT = 24, EDGE = 14;
  const TINT = { shield: ['rgba(176, 186, 190, .55)', '#5c6468'], t45: ['rgba(255, 196, 92, .26)', '#a8741a'], t30: ['rgba(255, 196, 92, .26)', '#a8741a'],
    curve: ['rgba(120, 190, 160, .26)', '#2f7a5b'] };
  let app = null, lying = [];                        // the last one is on top
  const sheetOf = (l) => { const s = app.doc.sheet(l.sheet); return s && !s.deleted && !s.archived && !s.folded && s.window ? s : null; };
  const find = (group) => lying.find((l) => l.group === group), isTurned = (id) => V.back.on(id);

  // ---------- painted ------------------------------------------------------------------------------------------
  function handles(l, s) {
    const at = (q) => app.board.toScreen(s, ...P.out(l, q)), mid = at([0, 0]);
    return Object.entries(P.KINDS[l.kind].corners).map(([kind, q]) => { const p = at(q), d = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
      return { kind, at: [p[0] + (p[0] - mid[0]) / d * OUT, p[1] + (p[1] - mid[1]) / d * OUT] }; });
  }
  function openings(c, l, at) {                      // those of the shield
    const k = l.w / V.shield.W / app.board.px(sheetOf(l));
    for (const h of V.shield.HOLES) {
      if (h.r) { const [x, y] = at([h.cx, h.cy]); c.moveTo(x + h.r * k, y); c.arc(x, y, h.r * k, 0, 7); continue; }
      [[h.x, h.y], [h.x + h.w, h.y], [h.x + h.w, h.y + h.h], [h.x, h.y + h.h]].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...at(q))); c.closePath();
    }
  }
  function handle(c, q) {
    const [x, y] = q.at;
    c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = '#fffefa'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = '#2d2a26'; c.stroke();
    c.beginPath();
    if (q.kind === 'close') { c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4);
      } else if (q.kind === 'turn') { c.arc(x, y, 5.5, -2.4, 1.9); c.moveTo(x - 6.5, y - 7); c.lineTo(x - 4, y - 3.6); c.lineTo(x - 0.5, y - 6); } else { c.moveTo(x - 5, y + 5);
      c.lineTo(x + 5, y - 5); c.moveTo(x, y - 5); c.lineTo(x + 5, y - 5); c.lineTo(x + 5, y); c.moveTo(x - 5, y); c.lineTo(x - 5, y + 5); c.lineTo(x, y + 5); }
    c.stroke();
  }
  function paint(c) {
    for (const l of lying) {
      const s = sheetOf(l), { full } = app.session.get();
      if (!s || (full && full !== s.id) || isTurned(s.id)) continue;
      const at = (q) => app.board.toScreen(s, ...P.out(l, q)), k = P.KINDS[l.kind], [fill, line] = TINT[l.kind];
      c.save(); c.beginPath();
      for (const r of [k.line].concat(k.holes)) { r.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...at(q))); c.closePath(); }
      if (l.kind === 'shield') openings(c, l, at);
      c.shadowColor = 'rgba(45, 42, 38, .28)'; c.shadowBlur = 8; c.shadowOffsetY = 2; c.fillStyle = fill; c.fill('evenodd');
      c.shadowColor = 'transparent'; c.lineWidth = 1.5; c.strokeStyle = line; c.stroke(); c.restore();
      handles(l, s).forEach((q) => handle(c, q));
    }
  }
  const redraw = () => kit.paint(app, 'plates', lying.length ? paint : null);

  // ---------- laid, taken away, held ---------------------------------------------------------------------------------
  function take(l) { lying = lying.filter((q) => q !== l); redraw(); }
  function change(l, now) { const i = lying.indexOf(l); if (i >= 0) lying[i] = now; redraw(); return now; }
  // In the middle of what is seen of the sheet.
  function lay(kind, group, s) {
    const el = app.board.el, [a, b] = [app.board.toSheet(s, 0, 0), app.board.toSheet(s, el.clientWidth, el.clientHeight)], w = s.window,
      clip = (v, lo, n) => Math.max(lo, Math.min(lo + n, v));
    const u0 = clip(a[0], w.u0, w.w), u1 = clip(b[0], w.u0, w.w), v0 = clip(a[1], w.v0, w.h), v1 = clip(b[1], w.v0, w.h),
      wide = Math.min(u1 - u0 || w.w, (v1 - v0 || w.h) * 1.4) * 0.5;
    lying.push({ kind, group, sheet: s.id, u: (u0 + u1) / 2, v: (v0 + v1) / 2, w: wide, a: 0 }); redraw();
  }
  function toggle(group, then, words) {
    const s = app.sheet(), had = find(group);
    // The button is not something held: the pen or the eraser comes back.
    root.setTimeout(() => { if (app.session.get().tool === group) app.session.set({ tool: then() }); });
    if (had && (!s || had.sheet === s.id)) { take(had); return; }
    if (!s || !V.sheets.isDrawing(s) || !s.window || s.folded) { app.toast('Choose a sheet to lay it on first.'); return; }
    if (had) take(had);
    lay(group === 'triangle' ? app.ui.pref('triangle', 't45') : group, group, s);
    kit.used(app, group); app.toast(words);
  }
  function ask(l, g) {                               // a touch on a plate
    if (l.kind === 'shield') return;
    const r = app.board.el.getBoundingClientRect(), other = l.kind === 't45' ? 't30' : 't45', now = () => lying.find((q) => q.group === l.group) || l;
    app.ui.menu([r.left + g.at[0], r.top + g.at[1]], [
      l.group === 'triangle' && { name: other === 't30' ? 'Use the 30-60 triangle' : 'Use the 45 triangle', icon: 'triangle',
        run: () => { app.ui.keep('triangle', other); change(now(), Object.assign({}, now(), { kind: other })); } },
      { name: 'Turn it over', icon: 'flip', run: () => change(now(), Object.assign({}, now(), { over: !now().over })) },
      { name: 'Set it straight', icon: 'reset', run: () => change(now(), Object.assign({}, now(), { a: 0 })) },
      { name: 'Take it away', icon: 'close', run: () => take(now()) }]);
  }
  function holding(l, kind) {
    let now = l;
    return {
      down() { lying = lying.filter((q) => q !== l).concat(l); redraw(); },
      move(g) {
        if (!g.moved || kind === 'close') return;
        now = change(now, V.shield.drag(l, kind, g.first, g.raw));
        const at = g.at, said = kind === 'turn' ? `${Math.round(-G.turnOf(now.a) * 1800 / Math.PI) / 10}°` : V.units.format(now.w);
        kit.paint(app, 'tool', kind === 'move' ? null : (c) => kit.tag(c, at, said));
      },
      up() { kit.paint(app, 'tool', null); if (kind === 'close') take(l); },
      tap(g) { kit.paint(app, 'tool', null); if (kind === 'close') take(l); else if (kind === 'move') ask(l, g); },
      cancel() { kit.paint(app, 'tool', null); change(now, l); },
    };
  }
  function grab(a, p, what) {
    const tool = V.commands.tool(what.tool);
    for (const l of lying.slice().reverse()) {
      const s = sheetOf(l), { full } = app.session.get();
      if (!s || (full && full !== s.id) || isTurned(s.id)) continue;
      const near = handles(l, s).find((q) => Math.hypot(q.at[0] - p[0], q.at[1] - p[1]) < (what.touch ? 24 : 16));
      if (near) return { sheet: s, tool: holding(l, near.kind) };
      const at = app.board.toSheet(s, p[0], p[1]);
      if (!P.on(l, at)) continue;
      const draws = tool && ['draw', 'draft'].includes(tool.group) && !what.touch;
      if (draws && (l.kind === 'shield' ? what.tool === 'erase' : P.edge(l, at, EDGE * app.board.px(s)))) return null;
      return { sheet: s, tool: holding(l, 'move') };
    }
    return null;
  }
  V.plates = {
    shieldOn: (id) => lying.find((l) => l.kind === 'shield' && l.sheet === id) || null,
    on: (id) => lying.filter((l) => l.sheet === id),
    edge: (g) => (g.space ? null : lying.filter((l) => l.sheet === g.sheet.id).map((l) => P.edge(l, g.raw, EDGE * g.px)).filter(Boolean).sort((a, b) => a.d - b.d)[0] || null),
    along: (guide, p) => P.along(guide, p),
  };
  const lead = () => kit.pen();
  const plate = (id, name, short, then, words, help) => V.tool({ id, name, short, icon: id, keys: [], group: 'draft', help, start: () => toggle(id, then, words) });
  plate('shield', 'Erasing shield', 'Shield', () => 'erase', 'Only what shows through the openings is erased. Move the plate with a finger or with Move.',
    'A thin plate with openings. While it lies on the sheet the eraser only rubs out what shows through them. The same button takes it away.');
  plate('triangle', 'Triangle', 'Triangle', lead, 'Start a line at an edge and it runs along it. Drag the triangle to move it.',
    'A 45 or a 30-60 triangle to draw along. Tap it to change to the other or turn it over. The same button takes it away.');
  plate('curve', 'French curve', 'Curve', lead, 'Start a line at the edge and it runs along it. Drag the curve to move it.',
    'A curved edge to draw along. Tap it to turn it over. The same button takes it away.');

  // ---------- the brush --------------------------------------------------------------------------------------------
  const BRUSH = 34;
  function sweep(g) {
    const d = g.data, s = g.app.doc.sheet(g.sheet.id), wear = (s && s.wear) || {}, r = BRUSH * g.px, pts = d.last ? [d.last, g.raw] : [g.raw];
    d.last = g.raw;
    if (wear.ghosts && wear.ghosts.length) {
      const n = pts[1] ? Math.max(1, Math.ceil(G.dist(pts[0], pts[1]) / r)) : 1,
        way = Array.from({ length: n }, (_, i) => (pts[1] ? G.mid(pts[0], pts[1]).map((_m, j) => pts[0][j] + (pts[1][j] - pts[0][j]) * (i + 1) / n) : pts[0]));
      const left = way.reduce((list, p) => list.flatMap((q) => G.rub(q, p, r) || [q]), wear.ghosts);
      if (left.length !== wear.ghosts.length || left.some((q, i) => q !== wear.ghosts[i])) {
        d.did = true;
        g.app.doc.change('Dust the sheet', (tx) => tx.patch('sheets', s.id,
          { wear: Object.assign({}, wear, { ghosts: left.length ? left : undefined, rubbed: left.length ? wear.rubbed : 0 }) }), { join: `dust:${d.id}` });
      }
    }
    const [x, y] = g.at;
    kit.paint(g.app, 'tool', (c) => { c.lineWidth = 1.6; c.strokeStyle = 'rgba(45, 42, 38, .45)'; c.beginPath();
      for (let i = -4; i <= 4; i++) { c.moveTo(x + i * 7.5, y - 9 + Math.abs(i)); c.lineTo(x + i * 8, y + 10 - Math.abs(i)); } c.stroke(); });
  }
  V.tool({
    id: 'brush', name: 'Dusting brush', short: 'Brush', icon: 'brush', keys: [], group: 'draw',
    help: 'Sweeps away the faint marks the eraser leaves on the sheet. Your lines are not touched.',
    down(g) { g.data.id = V.uid('d'); sweep(g); }, move: sweep,
    up(g) { kit.paint(g.app, 'tool', null); if (g.data.did) kit.used(g.app, 'brush'); else g.app.toast('Nothing to dust off here.'); },
    cancel(g) { kit.paint(g.app, 'tool', null); },
  });

  V.feature({ id: 'plates', grab, start(a) { app = a; a.doc.on('open', () => { lying = []; redraw(); }); a.doc.on('change', () => { if (lying.length) redraw(); });
    a.session.on('change', () => { if (lying.length) redraw(); }); } });
})(window);
