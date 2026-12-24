/* Drawing on Vellum: stacks beyond laying one sheet on another (which is in core/sheets.js): the sheets under a number,
   how a stack looks with its layers lifted apart, a new order, live copies, and a sheet rescaled with all that belongs to
   it. Pure: functions give fields to change, [[id, fields]] (tests/test_lens.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./numbers.js'); require('./sheets.js'); require('./geometry.js'); require('./lens.js'); }
  const S = V.sheets, N = V.numbers;
  const numbered = (list) => list.filter((s) => S.shown(s) && s.number && S.isDrawing(s));

  // Every sheet under a number ('all': every one), each with what is laid on it, and the details in bubbles on them. Lowest first.
  function under(list, key) {
    const all = numbered(list), out = [];
    let some = key === 'all' ? all : all.filter((s) => N.inStack(key, s.number));
    for (let more = some; more.length;) {
      more = all.filter((d) => !some.includes(d) && (d.lenses || []).some((l) => some.some((m) => m.id === l.on)));
      some = some.concat(more);
    }
    for (const s of N.order(some)) for (const q of S.stack(list, s)) if (S.isDrawing(q) && !out.includes(q)) out.push(q);
    return out;
  }
  const offers = (list) => { const all = numbered(list).map((s) => s.number); return N.stacks(all).concat(all.length > 1 ? [{ key: 'all', count: all.length }] : []); };
  // A number stack put in another order, lowest first. The sheets keep their places on the table.
  function sorted(list, ids) {
    const all = N.order(numbered(list)), mine = ids.filter((id) => all.some((s) => s.id === id)),
      places = mine.map((id) => all.findIndex((s) => s.id === id)).sort((a, b) => a - b), next = all.slice();
    mine.forEach((id, i) => { next[places[i]] = all.find((s) => s.id === id); });
    return next.map((s, i) => [s.id, { order: i }]).filter(([id, f]) => list.find((s) => s.id === id).order !== f.order);
  }

  // ---------- lifted apart: the stack seen from a corner -----------------------------------------------------
  // o: { n: how many layers, t: 0 flat to 1, box: the sheet on the screen { x, y, w, h }, view: { w, h }, gaps: one for each layer
  // after the first, drag: { i, dy } }. out(i, x, y) puts a point of the flat sheet on the screen; into() takes it back.
  function lifted(o) {
    const t = o.t * o.t * (3 - 2 * o.t), a = -0.62 * t, q = 1 - 0.5 * t, c = Math.cos(a), s = Math.sin(a), { box, view } = o, off = [0];
    for (let i = 1; i < o.n; i++) off.push(off[i - 1] + ((o.gaps && o.gaps[i]) || 1));
    const span = off[o.n - 1], wide = box.w * c + box.h * Math.abs(s), full = (box.w * Math.abs(s) + box.h * c) * q, each = Math.min(0.62, 1.8 / (span + 1));
    const k = 1 - t + t * Math.min(1, box.w / wide, view.w * 0.9 / wide, Math.max(160, view.h - 210) / (full * (1 + each * span)));
    const tall = full * k, gap = t * tall * each, half = (tall + gap * span) / 2, cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const held = (n, lo, hi) => n + t * ((lo > hi ? (lo + hi) / 2 : Math.min(Math.max(n, lo), hi)) - n);      // brought into sight
    const mx = held(cx, wide * k / 2 + 6, view.w - wide * k / 2 - 6), my = held(cy, 90 + half, view.h - 100 - half);
    const at = (i) => my + (span / 2 - off[i]) * gap + (o.drag && o.drag.i === i ? o.drag.dy : 0);
    return {
      k, q, a, gap, at, mx, cx, cy,
      out: (i, x, y) => { const dx = x - cx, dy = y - cy; return [mx + (dx * c - dy * s) * k, at(i) + (dx * s + dy * c) * k * q]; },
      into: (i, x, y) => { const u = (x - mx) / k, v = (y - at(i)) / (k * q); return [cx + u * c + v * s, cy - u * s + v * c]; },
    };
  }

  // ---------- live copies ------------------------------------------------------------------------------------
  // A sheet that shows another's drawing under its own, always as it is now.
  function copyOf(list, s, id) {
    const spot = S.freeSpot(list.filter(S.shown), { w: s.w, h: s.h, x: s.x + S.size(s).w + 40, y: s.y });
    const out = Object.assign({}, S.make(Object.assign({ kind: s.kind, name: s.name, w: s.w, h: s.h }, spot)),
      { id, copyOf: s.copyOf || s.id, number: N.next(list.map((q) => q.number)), window: s.window, z: S.topZ(list) + 1 });
    for (const f of ['paper', 'grid', 'model', 'cut', 'placed']) if (s[f] !== undefined) out[f] = s[f];
    return out;
  }

  // ---------- a sheet measured wrong ----------------------------------------------------------------------------
  // All that must change with it: its stack, live copies either way, and details drawn in place, with their hosts.
  function family(list, s, elevation) {
    const out = [], take = (q) => { for (const x of S.stack(list, q)) if (S.isDrawing(x) && !out.includes(x)) out.push(x); };
    take(s);
    if (elevation && s.number) numbered(list).filter((q) => N.level(q.number) === N.level(s.number)).forEach(take);
    for (let had = 0; had < out.length;) {
      had = out.length;
      for (const q of list.filter(S.shown)) {
        if (q.copyOf && out.some((x) => x.id === q.copyOf) !== out.includes(q)) { take(q); const from = list.find((x) => x.id === q.copyOf); if (from) take(from); }
        for (const l of q.lenses || []) { const host = !l.fit && list.find((x) => x.id === l.on);
          if (host && out.includes(host) !== out.includes(q)) take(out.includes(host) ? q : host); }
      }
    }
    return out;
  }
  // Every inch becomes f inches, so it looks the same and measures anew. itemsOf(id) gives a sheet's items.
  function rescale(list, s, f, itemsOf, elevation) {
    const some = family(list, s, elevation), r4 = V.geo.r4, sheets = [], items = [], grown = (p) => [r4(p[0] * f), r4(p[1] * f)];
    for (const q of some) {
      const w = q.window, fields = { window: { u0: w.u0 * f, v0: w.v0 * f, w: w.w * f, h: w.h * f }, placed: true, scaled: Math.round((q.scaled || 100) * f * 10) / 10 };
      if (q.wear && q.wear.ghosts) fields.wear = Object.assign({}, q.wear, { ghosts: q.wear.ghosts.map((g) => g.map(grown)) });
      if (q.grid) fields.grid = r4(q.grid * f);
      sheets.push([q.id, fields]);
      for (const it of itemsOf(q.id)) items.push([it.id, V.items.transform(it, { k: f })]);
    }
    for (const d of list) {                          // bubbles lie in the inches of the sheet they are on
      if (!(d.lenses || []).some((l) => some.some((q) => q.id === l.on))) continue;
      const lenses = d.lenses.map((l) => (some.some((q) => q.id === l.on) ? V.lens.map(l, grown, f) : l)), had = sheets.find(([id]) => id === d.id);
      if (had) had[1].lenses = lenses; else sheets.push([d.id, { lenses }]);
    }
    return { sheets, items, some };
  }

  V.stacks = { under, offers, sorted, lifted, copyOf, family, rescale };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
