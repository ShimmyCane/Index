/* Drawing on Vellum: snapping in the hand. V.kit.snap(g, { last, skip }) gives the point a tool should use, [u, v], and
   paints the mark of what it found. The rules are in core/snap.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), kit = V.kit, MOST = 1500;
  // Gathered from the sheet, what it shows of another, the sheets it lies with and the model under it. Kept until one changes.
  let kept = null;
  function gathered(app, sheet) {
    const near = V.sheets.stack(app.doc.sheets(), sheet).filter((s) => s.window && V.sheets.isDrawing(s)), ids = new Set([sheet.id, ...near.map((s) => s.id)]);
    for (const s of near) if (s.copyOf) ids.add(s.copyOf);
    const lists = [...ids].map((id) => app.doc.items(id)), models = near.filter((s) => s.model && V.sheets.kindOf(s).view);
    const key = lists.concat(models, models.map((s) => app.model(s.version)));
    if (kept && kept.sheet === sheet.id && kept.key.length === key.length && kept.key.every((k, i) => k === key[i])) return kept.set;
    const more = models.flatMap((s) => V.views.shapes(app.model(s.version).model, s).flatMap((q) => [q.pts, q.hole, q.face].filter(Boolean)));
    kept = { sheet: sheet.id, key, set: V.snap.set(lists.flat(), more.slice(0, MOST)) };
    return kept.set;
  }
  // Each sort of point has its own mark, as on a drafting screen.
  const SHAPES = {
    end: (c, r) => c.rect(-r, -r, 2 * r, 2 * r),
    middle: (c, r) => { c.moveTo(0, -r); c.lineTo(r, r * 0.8); c.lineTo(-r, r * 0.8); c.closePath(); },
    centre: (c, r) => c.arc(0, 0, r, 0, 7),
    quarter: (c, r) => { c.moveTo(0, -r); c.lineTo(r, 0); c.lineTo(0, r); c.lineTo(-r, 0); c.closePath(); },
    square: (c, r) => { c.moveTo(-r, -r); c.lineTo(-r, r); c.lineTo(r, r); c.moveTo(-r, 0); c.lineTo(0, 0); c.lineTo(0, r); },
    cross: (c, r) => { c.moveTo(-r, -r); c.lineTo(r, r); c.moveTo(r, -r); c.lineTo(-r, r); },
  };
  function mark(c, [x, y], got, from) {
    c.strokeStyle = '#c2461f'; c.lineWidth = 2; c.lineJoin = 'round';
    if (from) { c.save(); c.setLineDash([5, 5]); c.lineWidth = 1; c.beginPath(); c.moveTo(from[0], from[1]); c.lineTo(x, y); c.stroke(); c.restore(); }
    c.save(); c.translate(x, y); c.beginPath(); (SHAPES[got.as === 'corner' ? 'end' : got.as] || SHAPES.cross)(c, got.as === 'on' ? 5 : 8); c.stroke(); c.restore();
    c.font = '600 13px system-ui, sans-serif'; c.textBaseline = 'middle';
    const w = c.measureText(got.name).width + 12, wide = c.canvas.clientWidth || Infinity, left = x + 14 + w > wide ? x - 14 - w : x + 14;
    c.fillStyle = 'rgba(255, 254, 250, .92)'; c.beginPath(); c.roundRect(left, y - 34, w, 22, 6); c.fill();
    c.fillStyle = '#7d2c12'; c.fillText(got.name, left + 6, y - 22);
  }
  kit.snap = (g, o) => {
    const { app, sheet } = g, st = kit.style(app), { last, skip } = o || {}, ortho = !!last && (g.shift ? !st.ortho : st.ortho), hush = () => kit.paint(app, 'snap', null);
    if (!sheet || g.alt || (!st.snap && !ortho)) { hush(); return g.raw.slice(0, 2); }
    const set = st.snap ? gathered(app, sheet) : { points: [], segs: [], rounds: [] }, grid = st.snap && sheet.grid / g.px > 5 ? sheet.grid : 0;
    const got = V.snap.find(set, g.raw, { r: (g.touch ? 18 : 11) * g.px, last, skip, grid, ortho });
    if (!got.as || got.as === 'grid') hush();
    else { const at = kit.at(g, got.mark || got.p), from = got.from && kit.at(g, got.from); kit.paint(app, 'snap', (c) => mark(c, at, got, from)); }
    return got.p;
  };
})(window);
