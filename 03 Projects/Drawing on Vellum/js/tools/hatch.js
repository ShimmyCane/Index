/* Drawing on Vellum: hatching. Tap inside a closed area, or drag round one. The pattern is in inches, so a block is a block
   at any scale. V.hatching.look(app, hatches) gives the choices for hatches that are picked. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, H = V.hatches;
  const LIST = H.LIST.map((p) => ({ id: p.id, name: p.name, say: p.group })), lines = new WeakMap();
  // Every line that can close an area, as points: what is drawn, and what the model shows.
  function runs(app, sheet) {
    const all = V.sheets.stack(app.doc.sheets(), sheet).filter((s) => s.window && V.sheets.isDrawing(s)), out = [];
    for (const s of all) {
      const list = app.doc.items(s.id).concat(s.copyOf ? app.doc.items(s.copyOf) : []);
      if (!lines.has(list)) lines.set(list, list.filter((it) => !it.back
        && !['hatch', 'text', 'dim', 'measure', 'cutline', 'picture'].includes(it.kind)).flatMap((it) => V.items.shape(it).paths));
      out.push(...lines.get(list));
      if (s.model && V.sheets.kindOf(s).view) for (const q of V.views.shapes(app.model(s.version).model, s)) for (const ring of [q.pts, q.hole, q.face]) if (ring
        && ring.length > 2) out.push(ring.concat([ring[0]]));
    }
    return out;
  }
  function add(g, pts) {
    const { app, sheet } = g, s = kit.style(app), h = kit.textHeight(sheet), size = s.spacing && s.sized === s.pattern ? s.spacing : H.spacingFor(s.pattern, h, pts);
    const it = { kind: 'hatch', pts: pts.map((p) => G.round(p.slice(0, 2))), pattern: s.pattern, angle: s.angle || 0, spacing: size || undefined, color: s.color, weight: 'w1',
      bare: true };
    kit.put(app, sheet, 'Hatch', [it], 'hatch');
    if (!H.prims(it, 0).length) app.toast('This pattern is bigger than the area, so little of it shows. Make “Apart” smaller, or choose another.');
  }
  const same = (a, b) => a.length === b.length && G.dist(a[0], b[0]) < 0.01 && Math.abs(Math.abs(G.area(a)) - Math.abs(G.area(b))) < 0.01;
  V.tool({
    id: 'hatch', name: 'Hatch', icon: 'hatch', keys: ['H'], group: 'draft',
    help: 'Tap inside a closed area to fill it with a pattern, or drag round any area. Choose the pattern first, or change it after.',
    move(g) { if (g.moved) kit.draft(g, [{ id: 'draft', sheet: g.sheet.id, kind: 'poly', closed: g.points.length > 2, pts: g.points.map((p) => p.slice(0, 2)), color: 'blue',
      weight: 'w1' }]); },
    up(g) {
      kit.draft(g, null);
      const pts = G.thinRing(g.points.map((p) => p.slice(0, 2)), g.px * 0.7);
      if (pts.length > 2 && Math.abs(G.area(pts)) > (8 * g.px) ** 2) add(g, pts); else g.app.toast('Tap inside a closed area, or drag all the way round one.');
    },
    tap(g) {
      const { app, sheet } = g, win = g.space ? g.space.win : sheet.window, pts = V.region.around(runs(app, sheet), g.raw, win);
      if (!pts) { app.toast('That area is open somewhere. Close the gap, or drag round the area instead.'); return; }
      const had = app.doc.items(sheet.id).find((it) => it.kind === 'hatch' && same(it.pts, pts)), s = kit.style(app);
      if (!had) { add(g, pts); return; }             // the same area again: the new pattern takes the place of the old
      kit.change(app, 'Change the hatch', [had], { pattern: s.pattern, color: s.color, angle: s.angle || 0,
        spacing: (s.sized === s.pattern && s.spacing) || H.spacingFor(s.pattern, kit.textHeight(sheet), pts) || null });
      kit.used(app, 'hatch');
    },
    cancel(g) { kit.clear(g.app); },
    options(app) {
      const s = kit.style(app), sheet = app.sheet(), usual = sheet && sheet.window ? H.spacingFor(s.pattern, kit.textHeight(sheet)) : 0, out = [];
      out.push({ kind: 'choice', id: 'pattern', name: 'Pattern', value: s.pattern, choices: LIST, set: (pattern) => kit.keep(app, { pattern }) });
      if (usual) out.push({ kind: 'length', id: 'spacing', name: 'Apart', value: s.sized === s.pattern && s.spacing ? s.spacing : usual,
        say: 'From one line of the pattern to the next.', set: (v) => kit.keep(app, v > 0 ? { spacing: v, sized: s.pattern } : { spacing: null, sized: null }) });
      out.push({ kind: 'number', id: 'angle', name: 'Turned', value: s.angle || 0, unit: '°', set: (angle) => kit.keep(app, { angle }) }, kit.option(app, 'color'));
      return out;
    },
  });
  function look(app, list) {
    const s = app.sheet(), to = (name, f) => (v) => kit.change(app, name, list, f(v)), one = list.length === 1 ? list[0] : null, usual = one && H.spacingOf(one);
    return [{ kind: 'choice', id: 'pattern', name: 'Pattern', value: kit.common(list, 'pattern'), choices: LIST,
      set: (pattern) => { kit.keep(app, { pattern }); kit.change(app, 'Change the pattern', list,
      (it) => ({ pattern, spacing: H.spacingFor(pattern, kit.textHeight(s), it.pts) || null })); } }]
      .concat(usual ? [{ kind: 'length', id: 'spacing', name: 'Apart', value: usual, set: (v) => { if (v > 0) to('Change the hatch', (spacing) => ({ spacing }))(v); } }] : [],
        { kind: 'number', id: 'angle', name: 'Turned', value: kit.common(list, 'angle', 0), unit: '°', set: to('Turn the hatch', (angle) => ({ angle })) },
        { kind: 'toggle', id: 'edge', name: 'Edge line', value: !kit.common(list, 'bare', false), set: to('Change the hatch', (v) => ({ bare: v ? null : true })) });
  }
  V.hatching = { look, runs };
})(window);
