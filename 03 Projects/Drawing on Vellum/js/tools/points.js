/* Drawing on Vellum: tools that mark points one after another. Drag from one point to the next, or tap each. A size typed
   while drawing, or just after, is used exactly.

   V.kit.points({ id, name, icon, help, need(app): how many points, make(points, app, sheet, draft): an item or null,
     many: any number (a polyline), free: points from this one on only place a thing and do not snap, plain: no lining up
     with the last point, says(points, app): the size so far, exact(points, to, size, app): points with a typed size,
     resize(item, size): fields for what was just made, done(app, sheet, item, points): adds it in its own way,
     next(app, sheet, made, points): points to go on from })                                                        */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit;
  let now = null, last = null;                       // now: { tool, sheet, g, pts, to } being drawn; last: { tool, ids } just made
  const NEAR = 10;                                   // pixels: a tap this near the last point ends a polyline

  function preview(t, p) {
    const { g } = now, { app } = g, pts = p ? now.pts.concat([p]) : now.pts, it = t.make(pts, app, now.sheet, true);
    if (p) now.to = p;
    kit.draft(g, it ? [].concat(it).map((q, i) => Object.assign({ id: `draft-${i}`, sheet: now.sheet.id }, q)) : []);
    const said = p && t.says ? t.says(pts, app) : '';
    kit.paint(app, 'tool', (c) => {
      if (!now) return;
      c.strokeStyle = kit.BLUE; c.lineWidth = 2;
      for (const q of now.pts) { const [x, y] = kit.at(g, q); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); }
      if (said) kit.tag(c, kit.at(g, p), said);
    });
  }
  function drop(app) { now = null; kit.clear(app); app.ui.refresh(); }
  function finish(t, app, pts) {
    const { sheet, g } = now, it = t.make(pts, app, sheet);
    drop(app); kit.forget(app);
    if (!it) { if (t.none) app.toast(t.none); return; }
    const made = t.done ? t.done(app, sheet, it, pts) : kit.put(app, sheet, `Add ${t.a || `a ${t.name.toLowerCase()}`}`, [].concat(it), t.id);
    last = made && made.length ? { tool: t.id, ids: made.map((q) => q.id) } : null;
    const go = last && t.next ? t.next(app, sheet, made, pts) : null;
    if (go) now = { tool: t.id, sheet, g, pts: go };
  }
  function point(t, g, p) {
    const n = t.need(g.app), q = now.pts[now.pts.length - 1];
    if (q && now.pts.length < (t.free === undefined ? n : t.free) && G.dist(p, q) < g.px * 2) return;      // the same place twice
    now.pts.push(p);
    if (now.pts.length >= n) finish(t, g.app, now.pts); else if (t.many) g.app.ui.refresh();
  }
  const placing = (t) => t.free !== undefined && now && now.pts.length >= t.free;
  function where(t, g) {
    if (placing(t)) { kit.paint(g.app, 'snap', null); return g.raw.slice(0, 2); }
    return kit.snap(g, { last: now && !t.plain ? now.pts[now.pts.length - 1] : undefined });
  }
  function close(t, app, ring) {
    if (!now || now.pts.length < 2) { drop(app); return; }
    const pts = now.pts.slice();
    pts.closed = ring && pts.length > 2;
    finish(t, app, pts);
  }
  // A polyline: tap its first point to close it, its last to end it.
  function ends(t, g) {
    if (!t.many || now.pts.length < 2) return false;
    const near = (q) => { const a = kit.at(g, q); return Math.hypot(a[0] - g.at[0], a[1] - g.at[1]) < NEAR * (g.touch ? 2 : 1); };
    const ring = now.pts.length > 2 && near(now.pts[0]);
    if (!ring && !near(now.pts[now.pts.length - 1])) return false;
    close(t, g.app, ring);
    return true;
  }
  // A typed size: the point it leads to; or, when nothing is being drawn, a new size for what was just made.
  function exact(t, app, text) {
    const size = kit.size(text), it = last && last.tool === t.id && last.ids.length === 1 && app.doc.item(last.ids[0]);
    if (!size) return false;
    if (now && now.pts.length) {
      const pts = t.exact(now.pts, now.to || G.add(now.pts[now.pts.length - 1], [1, 0]), size, app);
      if (!pts) return false;
      if (t.many) { now.pts = pts; preview(t); } else finish(t, app, pts);
      return true;
    }
    const fields = it && t.resize && t.resize(it, size);
    if (fields) kit.change(app, 'Set the size', [it], fields);
    return !!fields;
  }
  function key(t, app, e) {
    const at = now && now.g && now.pts.length ? kit.at(now.g, now.to || now.pts[now.pts.length - 1]) : null, plain = !e.ctrlKey && !e.metaKey;
    if (t.exact && kit.typing(app, e, (text) => exact(t, app, text), at)) return true;
    if (!now) return false;
    if (e.key === 'Escape') { if (t.many && now.pts.length > 1) close(t, app, false); else drop(app); return true; }
    if (t.many && e.key === 'Enter') { close(t, app, false); return true; }
    if (t.many && plain && e.key.toLowerCase() === 'c') { close(t, app, true); return true; }
    if (e.key === 'Backspace') { now.pts.pop(); if (now.pts.length) preview(t); else drop(app); return true; }
    return false;
  }
  function options(t, app) {
    const out = [], miss = () => app.toast(`Draw it first, then type its size, such as ${t.hint}.`);
    if (t.many && now && now.tool === t.id && now.pts.length > 1) {
      out.push({ kind: 'button', id: 'end', name: 'Finish', icon: 'check', run: () => close(t, app, false) },
        { kind: 'button', id: 'close', name: 'Close it', icon: 'poly', run: () => close(t, app, true) });
    }
    if (t.exact) out.push({ kind: 'text', id: 'exact', name: t.sizeName || 'Size', value: '', hint: t.hint, set: (v) => { if (v.trim() && !exact(t, app, v)) miss(); } });
    return out.concat(t.options ? t.options(app) : []);
  }
  kit.points = (t) => {
    const { free, ...plain } = t, tool = Object.assign({ group: 'draft', snap: true }, plain, {
      down(g) {
        const { app } = g;
        if (now && (now.tool !== t.id || now.sheet.id !== g.sheet.id)) drop(app);
        g.data.fresh = !now;
        if (!now) { if (t.fresh) t.fresh(); now = { tool: t.id, sheet: g.sheet, pts: [], g }; point(t, g, where(t, g)); if (now) preview(t); return; }
        now.g = g;
        preview(t, where(t, g));
      },
      move(g) { if (now && g.moved) { now.g = g; preview(t, where(t, g)); } },
      up(g) { if (!now) return; now.g = g; point(t, g, where(t, g)); if (now) preview(t); },
      tap(g) {                                       // a finger that does not draw may still mark points: it has not been down
        if (g.data.fresh === undefined) tool.down(g);
        if (!now || g.data.fresh) return;
        now.g = g;
        if (ends(t, g)) return;
        point(t, g, where(t, g));
        if (now) preview(t);
      },
      cancel(g) { if (now && g.data.fresh) drop(g.app); else if (now) preview(t); },
      hover(g) { if (now && now.sheet.id === g.sheet.id) { now.g = g; preview(t, where(t, g)); } else kit.snap(g); },
      stop(app) { if (t.many && now && now.pts.length > 1) close(t, app, false); else drop(app); kit.forget(app); last = null; },
      key: (app, e) => key(t, app, e),
      options: (app) => options(t, app),
    });
    delete tool.many; delete tool.next;                                // kept here, not by the board
    return V.tool(tool);
  };
  kit.drawing = () => (now ? { tool: now.tool, points: now.pts.length } : null);
})(window);
