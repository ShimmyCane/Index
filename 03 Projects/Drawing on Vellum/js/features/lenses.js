/* Drawing on Vellum: details in their bubbles. A bubble on a section shows a detail sheet inside it when you come close.
   A line drawn inside an open bubble goes on the detail sheet, and a message says so. The rules are in core/lens.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, S = V.sheets, L = V.lens;
  const across = (lens, px) => 2 * Math.max(lens.rx, lens.ry) / px, extent = (app, d) => V.items.bounds(app.doc.items(d.id).filter((it) => !it.back));
  const boxOf = (lens, at, px) => { const [x, y] = at([lens.u - lens.rx, lens.v - lens.ry]); return { x, y, w: 2 * lens.rx / px, h: 2 * lens.ry / px }; };
  let moving = null, told = '';                      // { host, lens: as it was, now } while a bubble is dragged

  // ---------- painted -----------------------------------------------------------------------------------------
  function tag(c, text, b) {                         // the number, on a small flag at the bubble's upper right
    const a = -Math.PI / 4, x = b.x + b.w / 2 + Math.cos(a) * b.w / 2, y = b.y + b.h / 2 + Math.sin(a) * b.h / 2, high = Math.max(9, Math.min(14, b.w / 7));
    c.font = `700 ${high}px system-ui, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'left';
    const w = c.measureText(text).width + high;
    c.fillStyle = '#ffe3a3'; c.strokeStyle = '#2d2a26'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(x, y - high * 0.9, w, high * 1.8, high * 0.45); c.fill(); c.stroke();
    c.fillStyle = '#2d2a26'; c.fillText(text, x + high / 2, y + high * 0.05);
  }
  function one(app, c, how, detail, lens) {
    const { box, win } = how, k = box.w / win.w, b = boxOf(lens, (p) => [box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k], how.px), size = across(lens, how.px),
      up = L.strength(size);
    if (size < 8 || b.x > box.x + box.w || b.y > box.y + box.h || b.x + b.w < box.x || b.y + b.h < box.y) return;
    const ring = () => { c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7); };
    if (up > 0 && detail.window) {
      const all = c.globalAlpha, n = app.doc.items(detail.id).length, veil = n > 7 || lens.fit ? 1 : n ? 0.85 : 0.5;      // a detail just begun is traced from what lies under it
      const own = L.view(extent(app, detail), lens), j = own.w / b.w, wide = Math.max(0, (box.w - b.w) / 2);      // as wide as the sheet, so its lines are as heavy
      c.save(); ring(); c.clip(); c.globalAlpha = all * up * veil;
      c.fillStyle = '#fffefa'; c.fillRect(b.x, b.y, b.w, b.h);
      c.globalAlpha = all * up;
      app.board.paintSheet(c, detail, { x: b.x - wide, y: b.y, w: b.w + 2 * wide, h: b.h },
        { win: { u0: own.u0 - wide * j, v0: own.v0, w: own.w + 2 * wide * j, h: own.h }, bare: true, level: 'live' });
      c.restore();
    }
    c.strokeStyle = '#2d2a26'; c.lineWidth = Math.max(1, Math.min(2.5, b.w / 60)); ring(); c.stroke();
    if (size > 26) tag(c, detail.number || detail.name || 'Detail', b);
  }
  let app = null;                                    // the hooks are given the sheet, not the page's app
  function over(c, sheet, how) {
    for (const { sheet: d, lens } of L.on(app.doc.sheets(), sheet)) one(app, c, how, d, moving && moving.host === sheet.id && L.same(moving.was, lens) ? moving.now : lens);
  }

  // ---------- drawing in one that is open -------------------------------------------------------------------------
  const OWN = ['select', 'move', 'lens', 'cutline', 'measure', 'shield', 'triangle', 'curve'];
  function openAt(sheet, at, least) {
    if (!sheet.window || sheet.folded) return null;
    return L.at(app.doc.sheets(), sheet, app.board.toSheet(sheet, at[0], at[1]), 1 / app.board.px(sheet), least);
  }
  function onto(a, sheet, at, tool, down) {
    if (!['draw', 'draft'].includes(tool.group) || OWN.includes(tool.id) || !S.isDrawing(sheet)) return null;
    const got = openAt(sheet, at, L.FROM);
    if (!got || !got.sheet.window) { if (down) told = ''; return null; }
    if (down) {
      const key = `${got.sheet.id}|${sheet.id}`, name = S.title(got.sheet);
      if (told !== key) app.toast(tool.id === 'erase' ? `Erasing on ${name}, the detail in this bubble.` : `This goes on ${name}, the detail in this bubble.`);
      told = key;
    }
    return { sheet: got.sheet, box: boxOf(got.lens, (p) => app.board.toScreen(sheet, p[0], p[1]), app.board.px(sheet)), win: L.view(extent(app, got.sheet), got.lens) };
  }

  // ---------- going there and back -------------------------------------------------------------------------------
  function goTo(s) {
    if (s.archived || s.folded) app.setSheet('Unfold the sheet', s, { archived: null, folded: false }, { undo: false });
    if (app.session.get().full) app.session.set({ full: s.id });
    const now = app.doc.sheet(s.id);
    app.board.choose(now); app.board.fit([now], { ease: true });
  }
  function toBubble(d) {
    const lens = d.lenses.find((l) => app.doc.sheet(l.on)), host = lens && app.doc.sheet(lens.on);
    if (!host) { app.toast('The sheet with its bubble is gone.'); return; }
    if (host.archived || host.folded) app.setSheet('Unfold the sheet', host, { archived: null, folded: false }, { undo: false });
    app.session.set({ full: null }); app.board.choose(app.doc.sheet(host.id));
    root.requestAnimationFrame(() => {
      const cam = app.board.camera(), b = boxOf(lens, (p) => app.board.toScreen(host, p[0], p[1]), app.board.px(host)), W = app.board.el.clientWidth, H = app.board.el.clientHeight;
      const zoom = Math.min(cam.zoom * Math.min(W, H) * 0.55 / Math.max(b.w, b.h), 8);
      app.board.look({ zoom, x: cam.x + (b.x + b.w / 2) / cam.zoom - W / 2 / zoom, y: cam.y + (b.y + b.h / 2) / cam.zoom - H / 2 / zoom }, { ease: true });
    });
  }

  // ---------- making, linking, unlinking ----------------------------------------------------------------------------
  const write = (name, fields) => app.doc.change(name, (tx) => { for (const [id, f] of fields) tx.patch('sheets', id, f); });
  function fresh(host, mark) {
    const s = L.detail(app.doc.sheets(), host, mark, { id: V.uid('s') });
    app.doc.change('New detail', (tx) => { for (const [id, f] of L.unlink(app.doc.sheets(), Object.assign({}, mark, { on: host.id }))) tx.patch('sheets', id, f);
      tx.put('sheets', s); });
    kit.used(app, 'lens');
    app.toast(`${s.number} is a new detail sheet. Draw on it, or right here in the bubble.`);
  }
  function link(host, mark, d) {
    write('Show a detail', L.link(app.doc.sheets(), d, Object.assign({}, mark, { on: host.id }), extent(app, d)));
    kit.used(app, 'lens');
  }
  const place = (at) => { const r = app.board.el.getBoundingClientRect(); return [r.left + at[0], r.top + at[1]]; };
  function others(host, mark, not) {
    const list = app.doc.sheets().filter((s) => S.shown(s) && S.isDrawing(s) && s.id !== host.id && s.id !== not && s.window
      && (['detail', 'sketch', 'blank', 'section'].includes(s.kind) || s.lenses));
    return list.sort((a, b) => V.numbers.compare(a.number, b.number)).map((s) => ({ name: S.title(s), icon: 'detail', run: () => link(host, mark, s) }));
  }
  function askNew(host, mark, at) {
    const list = others(host, mark);
    if (!list.length) { fresh(host, mark); return; }
    app.ui.menu(place(at), [{ name: 'New detail sheet', icon: 'sheet-new', run: () => fresh(host, mark) }, { head: 'Or show one that is there' }].concat(list));
  }
  function askOld(host, got, at) {
    const list = others(host, got.lens, got.sheet.id);
    app.ui.menu(place(at), [{ name: `Go to ${S.title(got.sheet)}`, icon: 'detail', run: () => goTo(got.sheet) },
      { name: got.lens.fit ? 'Show it at its own place' : 'Fit all of it in the bubble', icon: 'fit',
        run: () => write('Fit the detail', [[got.sheet.id, { lenses: got.sheet.lenses.map((l) => (L.same(l, got.lens) ? Object.assign({}, l, { fit: !l.fit }) : l)) }]]) },
      { name: 'Take the bubble away', icon: 'close', say: 'The detail sheet stays.', run: () => write('Unlink the detail', L.unlink(app.doc.sheets(), got.lens)) }]
      .concat(list.length ? [{ head: 'Show another in it' }] : [], list));
  }

  // ---------- the tool ---------------------------------------------------------------------------------------------------
  // Drag on empty paper: a bubble from its middle outwards. Drag a bubble: it moves; by its edge: its size changes.
  function change(g) {
    const { lens, how } = g.data;
    if (how === 'new') return L.circle(g.data.c, kit.snap(g));
    const d = G.sub(g.raw, g.first);
    if (how === 'move') return Object.assign({}, lens, { u: G.r4(lens.u + d[0]), v: G.r4(lens.v + d[1]) });
    const k = Math.max(0.1, G.dist(g.raw, [lens.u, lens.v]) / (G.dist(g.first, [lens.u, lens.v]) || 1));
    return Object.assign({}, lens, { rx: G.r4(lens.rx * k), ry: G.r4(lens.ry * k) });
  }
  const paths = (list) => list.filter((it) => it.kind === 'ink' || it.kind === 'circle' || it.kind === 'poly').flatMap((it) => V.items.shape(it).paths);
  V.tool({
    id: 'lens', name: 'Detail bubble', short: 'Detail', icon: 'lens', keys: ['B'], group: 'draft',
    help: 'Drag a circle round a part, or tap inside a circle you drew. It gets a detail sheet, which shows inside the circle when you come close.',
    down(g) {
      const got = L.at(g.app.doc.sheets(), g.sheet, g.raw, 1 / g.px, 0);
      if (!got) { g.data.how = 'new'; g.data.c = kit.snap(g); return; }
      const { lens } = got, edge = Math.sqrt(((g.raw[0] - lens.u) / lens.rx) ** 2 + ((g.raw[1] - lens.v) / lens.ry) ** 2);
      Object.assign(g.data, { got, lens, how: (1 - edge) * across(lens, g.px) / 2 < 14 ? 'size' : 'move' });
    },
    move(g) {
      if (!g.moved) return;
      const now = change(g);
      if (g.data.how === 'new') { kit.draft(g, [{ id: 'draft', sheet: g.sheet.id, kind: 'circle', c: [now.u, now.v], r: now.rx, color: 'blue' }]); return; }
      moving = { host: g.data.lens.on, was: g.data.lens, now }; g.app.board.redraw();
    },
    up(g) {
      const now = change(g), { how, got, lens } = g.data;
      moving = null; kit.clear(g.app); g.app.board.redraw();
      if (how === 'new') { if (now.rx > 6 * g.px) askNew(g.sheet, now, g.at); return; }
      write(how === 'move' ? 'Move the bubble' : 'Change the bubble', [[got.sheet.id, { lenses: got.sheet.lenses.map((l) => (L.same(l, lens) ? now : l)) }]]);
    },
    tap(g) {
      kit.clear(g.app);
      const got = L.at(g.app.doc.sheets(), g.sheet, g.raw, 1 / g.px, 0);
      if (got) { askOld(app.doc.sheet(got.lens.on), got, g.at); return; }
      const loop = V.region.loop(paths(g.app.doc.items(g.sheet.id)), g.raw);
      if (loop) askNew(g.sheet, L.around(loop), g.at); else g.app.toast('Drag a circle round the part to show bigger, or tap inside one you drew.');
    },
    cancel(g) { moving = null; kit.clear(g.app); g.app.board.redraw(); },
  });

  const C = (id, name, icon, help, when, run, more) => V.command(Object.assign({ id: `lens.${id}`, name, icon, help, group: 'sheet', on: ['sheet'],
    when: (a) => !!a.sheet() && when(a.sheet()), run: (a) => run(a.sheet()) }, more));
  C('open', 'Go to a detail', 'lens', 'Goes to the sheet shown in a bubble on this one. Two touches on an open bubble do the same.',
    (s) => L.on(app.doc.sheets(), s).length > 0, (s) => {
    const all = L.on(app.doc.sheets(), s), at = [app.board.el.clientWidth / 2, app.board.el.clientHeight / 2];
    if (all.length === 1) goTo(all[0].sheet); else app.ui.menu(place(at), all.map((q) => ({ name: S.title(q.sheet), icon: 'detail', run: () => goTo(q.sheet) })));
  }, { short: 'Details', rank: 64 });
  C('back', 'Back to its bubble', 'back', 'Goes to the bubble this detail shows in.', (s) => !!s.lenses, toBubble, { short: 'Bubble', rank: 12 });
  C('unlink', 'Unlink from its bubble', 'close', 'The detail no longer shows in a bubble. Its sheet stays.', (s) => !!s.lenses,
    (s) => write('Unlink the detail', [[s.id, { lenses: null }]]), { short: 'Unlink', rank: 90 });

  V.feature({ id: 'lenses', start(a) { app = a; }, paint: { over }, onto,
    twice(a, sheet, at) { const got = openAt(sheet, at, L.FROM); if (got) goTo(got.sheet); return !!got; } });
})(window);
