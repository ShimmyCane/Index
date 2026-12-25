/* Drawing on Vellum: the eraser. A line drawn by hand goes piece by piece, as on paper, and leaves a faint trace until it
   is dusted off. A drafted thing goes whole. Under an erasing shield only what shows through its openings goes. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit;
  const SIZES = [['8', 'Small'], ['16', 'Medium'], ['34', 'Large']].map(([id, name]) => ({ id, name })), GHOSTS = 60;
  const reach = (g) => Number(kit.style(g.app).rubber || 16) * g.px;
  const filled = (it) => it.kind === 'hatch' || it.kind === 'text';

  // What the eraser may touch at a point: not under a shield, and not under an open bubble.
  function allowed(g) {
    const d = g.data, plate = V.plates && V.plates.shieldOn(g.sheet.id), k = 1 / g.px;
    const lenses = g.space ? [] : V.lens.on(g.app.doc.sheets(), g.sheet).map((q) => q.lens).filter((l) => 2 * Math.max(l.rx, l.ry) * k >= V.lens.FROM);
    d.plate = plate; d.step = plate ? plate.w / 60 : undefined;
    if (!plate && !lenses.length) return null;
    return (p) => (!plate || !V.shield.onPlate(plate, p) || V.shield.inHole(plate, p)) && !lenses.some((l) => V.lens.inside(l, p));
  }
  function begin(g) {
    const d = g.data;
    d.list = g.app.doc.items(g.sheet.id).filter((it) => it.kind !== 'picture' && !it.back);
    d.left = new Map(); d.gone = new Set(); d.traces = []; d.may = allowed(g);
    d.boxes = new Map(d.list.map((it) => [it, V.items.box(it)]));
  }
  // Rubs at one point: r inches round p.
  function rub(g, p, r) {
    const d = g.data;
    for (const it of d.list) {
      const b = d.boxes.get(it);
      if (!b || d.gone.has(it) || p[0] < b[0] - r || p[0] > b[2] + r || p[1] < b[1] - r || p[1] > b[3] + r) continue;
      if (it.kind === 'ink') {
        const had = d.left.get(it) || [it.pts], next = had.flatMap((pts) => G.rub(pts, p, r, d.may, d.step) || [pts]);
        if (next.length !== had.length || next.some((q, i) => q !== had[i])) { d.left.set(it, next); if (!next.length) d.gone.add(it); }
      } else if (!d.may || d.may(p)) {
        const near = filled(it) && it.kind === 'hatch' ? Infinity : V.items.near(it, p);
        if (near < r) d.gone.add(it);
      }
    }
  }
  function show(g) {
    const d = g.data, hide = new Set([...d.gone, ...d.left.keys()]);
    const some = [...d.left].flatMap(([it, runs]) => (d.gone.has(it) ? [] : runs.map((pts) => Object.assign({}, it, { pts }))));
    kit.draft(g, some, [...hide].map((it) => it.id));
    const r = Number(kit.style(g.app).rubber || 16), at = g.at;
    kit.paint(g.app, 'tool', (c) => { c.strokeStyle = 'rgba(45, 42, 38, .7)'; c.fillStyle = 'rgba(255, 255, 255, .5)'; c.lineWidth = 1.5; c.beginPath();
      c.arc(at[0], at[1], r, 0, 7); c.fill(); c.stroke(); });
  }
  function tapHatch(g) {                             // a hatch goes only with a touch on it alone, never by rubbing a line in it
    const d = g.data;
    if (g.moved || d.gone.size || d.left.size || (d.may && !d.may(g.raw))) return;
    const it = d.list.slice().reverse().find((q) => q.kind === 'hatch' && G.inside(g.raw, q.pts));
    if (it) d.gone.add(it);
  }
  function finish(g) {
    const { app, sheet, data: d } = g;
    kit.clear(app);
    if (!d.gone.size && !d.left.size) return false;
    const traces = [...d.left].filter(([it]) => it.pts.length > 1).map(([it]) => G.thin(it.pts, sheet.window.w / 400).map((p) => G.round(p.slice(0, 2))));
    app.doc.change('Erase', (tx) => {
      for (const it of d.gone) tx.remove('items', it.id);
      for (const [it, runs] of d.left) {
        if (d.gone.has(it)) continue;
        tx.patch('items', it.id, { pts: runs[0] });      // the longest history stays with the first piece
        runs.slice(1).forEach((pts) => tx.put('items', Object.assign({}, it, { id: V.uid('i'), pts })));
      }
      const w = (tx.get('sheets', sheet.id) || sheet).wear || {};
      tx.patch('sheets', sheet.id, { wear: Object.assign({}, w, { rubbed: (w.rubbed || 0) + 1 }, traces.length && { ghosts: (w.ghosts || []).concat(traces).slice(-GHOSTS) }) });
    });
    kit.used(app, 'erase');
    return true;
  }
  V.tool({
    id: 'erase', name: 'Eraser', short: 'Erase', icon: 'erase', keys: ['E'], group: 'draw',
    help: 'Rubs out a drawn line where you pass over it. A drafted line, shape or word goes whole. Touch a hatch to take it away.',
    options: (app) => [{ kind: 'choice', id: 'rubber', name: 'Size', value: String(kit.style(app).rubber || 16), choices: SIZES, set: (v) => kit.keep(app, { rubber: v }) }],
    down(g) { begin(g); g.data.last = g.raw; rub(g, g.raw, reach(g)); show(g); },
    move(g) {
      const r = reach(g), d = g.data, pts = g.points.slice(d.done || 1);
      d.done = g.points.length;
      for (const p of pts) {                         // no gaps, however fast it goes
        const n = Math.max(1, Math.ceil(G.dist(d.last, p) / (r * 0.6)));
        for (let i = 1; i <= n; i++) rub(g, G.add(d.last, G.mul(G.sub(p, d.last), i / n)), r);
        d.last = p;
      }
      show(g);
    },
    up(g) { tapHatch(g); if (!finish(g) && g.data.plate) g.app.toast('The shield is down: only what shows through its openings is erased.'); },
    cancel(g) { kit.clear(g.app); },
    hover(g) { g.data.list = g.data.list || []; const r = Number(kit.style(g.app).rubber || 16), at = g.at;
      kit.paint(g.app, 'tool', (c) => { c.strokeStyle = 'rgba(45, 42, 38, .5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(at[0], at[1], r, 0, 7); c.stroke(); }); },
  });
})(window);
