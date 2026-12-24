/* Drawing on Vellum: what is picked, on the sheet: its frame, its handles, and dragging them. A drag shows new items in
   place of the old and writes them down once, when it is let go.

   V.held.drag(app, sheet, items, name, how)   a gesture tool { down, move, up, tap, cancel }: how(g) gives the new items
   V.held.moving(app, sheet, items)            the same, for moving them; what is held snaps by its own nearest point  */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, I = V.items;
  const OUT = 9, TURN = 34;                          // pixels from the frame to its corners, and to the turning handle
  const LEVEL = ['text', 'circle', 'cutline', 'picture'];      // turning these says nothing, or cannot be done
  const usable = (app) => { const t = app.session.get().tool; return t === 'select' || t === 'move'; };
  let dragging = false;

  // ---------- the frame and its handles -----------------------------------------------------------------------
  // On the screen: { box: [x0, y0, x1, y1], list: [{ at, kind: 'grip' | 'size' | 'turn', ... }] }
  function handles(app) {
    const { sheet, items } = app.picked(), b = items.length && sheet && !sheet.folded && I.bounds(items);
    if (!b || !usable(app) || app.ui.phone()) return null;
    const S = (p) => app.board.toScreen(sheet, p[0], p[1]), [x0, y0] = S([b[0], b[1]]), [x1, y1] = S([b[2], b[3]]), box = [x0 - OUT, y0 - OUT, x1 + OUT, y1 + OUT];
    const one = items.length === 1 ? items[0] : null, grips = one ? I.grips(one) : [], list = grips.map((q, i) => ({ kind: 'grip', i, at: S(q.p), side: q.side }));
    if (!grips.length || one.kind === 'text' || one.kind === 'hatch') {
      const u = (i) => b[i ? 2 : 0], v = (j) => b[j ? 3 : 1];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) list.push({ kind: 'size', at: [box[i ? 2 : 0], box[j ? 3 : 1]], from: [u(i), v(j)], to: [u(!i), v(!j)] });
    }
    if (items.some((it) => !LEVEL.includes(it.kind))) {
      const mid = (box[0] + box[2]) / 2, over = box[1] > TURN + 14;
      list.push({ kind: 'turn', at: [mid, over ? box[1] - TURN : box[3] + TURN], stem: [mid, over ? box[1] : box[3]] });
    }
    return { sheet, items, one, box, bounds: b, list };
  }
  function paint(app, c) {
    const h = !dragging && handles(app);
    if (!h) return;
    const [x0, y0, x1, y1] = h.box;
    kit.dashed(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
    c.lineWidth = 2; c.strokeStyle = kit.BLUE;
    for (const q of h.list) {
      const [x, y] = q.at, r = q.side ? 5 : 6;
      if (q.kind === 'turn') { c.beginPath(); c.moveTo(q.stem[0], q.stem[1]); c.lineTo(x, y); c.stroke(); }
      c.fillStyle = q.kind === 'grip' ? '#ffe3a3' : '#fffefa';
      c.beginPath(); if (q.kind === 'size') c.rect(x - r, y - r, 2 * r, 2 * r); else c.arc(x, y, q.kind === 'turn' ? 8 : r, 0, 7);
      c.fill(); c.stroke();
    }
  }

  // ---------- dragging -------------------------------------------------------------------------------------------
  // What is different in a new item, as fields to change.
  function changed(was, now) {
    const f = {};
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (was[k] !== now[k]) f[k] = now[k] === undefined ? null : now[k];
    return f;
  }
  function drag(app, sheet, items, name, how) {
    let now = null;
    const end = () => { dragging = false; kit.clear(app); app.board.redraw(); };
    return {
      down(g) { dragging = true; now = null; g.data.start = g.first.slice(0, 2); app.board.redraw(); },
      move(g) {
        if (!g.moved) return;
        now = how(g);
        if (now) kit.draft(g, now, items.map((it) => it.id));
      },
      up() {
        const list = now;
        now = null; end();
        if (!list) return;
        kit.change(app, name, list, (it) => changed(items.find((q) => q.id === it.id), it));
        kit.used(app, app.session.get().tool);
      },
      tap: end, cancel: end,
    };
  }
  // The point of the items nearest the pointer is what snaps, so a corner lands on a corner.
  function moving(app, sheet, items) {
    const skip = new Set(items.map((it) => it.id)), name = items.length > 1 ? 'Move things' : `Move the ${I.of(items[0]).name.toLowerCase()}`;
    let held = null;
    return drag(app, sheet, items, name, (g) => {
      const from = g.data.start, square = g.shift ? !kit.style(app).ortho : kit.style(app).ortho;
      if (held === null) {
        const near = items.flatMap((it) => I.snaps(it)).map((s) => ({ p: s.p, d: G.dist(s.p, from) })).sort((a, b) => a.d - b.d)[0];
        held = near && near.d < 40 * g.px ? near.p : false;
      }
      const base = held || from, raw = G.add(base, G.sub(g.raw, from));
      const to = held || square ? kit.snap(Object.assign({}, g, { raw }), { skip, last: square ? base : undefined }) : raw;
      return items.map((it) => I.transform(it, { du: to[0] - base[0], dv: to[1] - base[1] }));
    });
  }
  function gripping(app, h, q) {
    const it = h.one, skip = new Set([it.id]);
    // the other end of a line, so that it can be held square
    const last = it.a && it.b && it.kind !== 'dim' ? [it.b, it.a][q.i] : undefined;
    return drag(app, h.sheet, [it], `Change the ${I.of(it).name.toLowerCase()}`, (g) => [Object.assign({}, it, I.grips(it)[q.i].set(kit.snap(g, { skip, last })))]);
  }
  function sizing(app, h, q) {
    const about = q.to, full = G.sub(q.from, q.to), l = G.dist(q.from, q.to) || 1;
    return drag(app, h.sheet, h.items, 'Change the size', (g) => {
      const p = G.add(q.from, G.sub(g.raw, g.data.start)), k = Math.max(0.02, G.dot(G.sub(p, about), full) / (l * l));
      return h.items.map((it) => I.transform(it, { about, k }));
    });
  }
  function turning(app, h) {
    const b = h.bounds, about = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    return drag(app, h.sheet, h.items, 'Turn', (g) => {
      const run = G.angle(about, g.raw) - G.angle(about, g.data.start), turn = V.select.steady(Math.atan2(Math.sin(run), Math.cos(run))), at = g.at;
      kit.paint(app, 'tool', (c) => kit.tag(c, at, `${Math.round(-turn * 1800 / Math.PI) / 10}°`));
      return h.items.map((it) => I.transform(it, { about, turn }));
    });
  }

  // What a pointer takes hold of before anything else: a handle; or, with a finger or Move, what is picked under it.
  function grab(app, p, what) {
    const h = handles(app);
    if (!h) return null;
    const reach = what.touch ? 24 : 12, near = h.list.map((q) => ({ q, d: Math.hypot(q.at[0] - p[0], q.at[1] - p[1]) })).filter((q) => q.d <= reach).sort((a, b) => a.d - b.d)[0];
    if (near) return { sheet: h.sheet, tool: { grip: gripping, size: sizing, turn: turning }[near.q.kind](app, h, near.q) };
    if (!what.sheet || what.sheet.id !== h.sheet.id || what.part !== 'body') return null;
    if (app.session.get().tool === 'select' && !what.touch) return null;      // the tool itself decides
    const q = app.board.toSheet(h.sheet, p[0], p[1]);
    if (!V.select.at(h.items, q, (what.touch ? 14 : 8) * app.board.px(h.sheet))) return null;
    const tool = moving(app, h.sheet, h.items), end = tool.tap;
    tool.tap = (g) => { end(g); V.held.tapped(g); };
    return { sheet: h.sheet, tool };
  }
  V.held = { handles, drag, moving, tapped: () => {} };
  V.feature({ id: 'held', grab, start(app) {
    const again = () => kit.paint(app, 'picked', app.session.get().items.length && usable(app) ? (c) => paint(app, c) : null);
    app.session.on('change', again); app.doc.on('change', again);
  } });
})(window);
