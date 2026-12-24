/* Drawing on Vellum: the drafting items. Each kind says how it is drawn, touched, moved and snapped to, as core/items.js
   asks. Angles of a rectangle and a hatch are degrees, clockwise on the sheet; an arc runs from `from` to `to`, radians,
   clockwise, with to after from. A record that lacks a field it needs draws nothing. Pure (tests/test_drafting.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./geometry.js'); require('./annotate.js'); require('./hatches.js'); }
  const G = V.geo, A = V.annotate, DEG = 180 / Math.PI;
  const pt = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const deg = (r) => { const d = Math.round(r * DEG * 1000) / 1000 % 360; return d > 180 ? d - 360 : d <= -180 ? d + 360 : d + 0; };
  const len = (n) => Math.max(G.r4(n), 0.0001);
  const pairs = (pts, closed) => pts.slice(1).map((p, i) => [pts[i], p]).concat(closed && pts.length > 2 ? [[pts[pts.length - 1], pts[0]]] : []);
  const middles = (pts, closed) => pairs(pts, closed).map(([a, b]) => ({ p: G.mid(a, b), as: 'middle' }));
  const swap = (list, i, q) => list.map((p, k) => (k === i ? q.slice(0, 2).concat(p.slice(2)) : p));
  const two = (it, at) => ({ a: at(it.a), b: at(it.b) });
  const twoGrips = (it) => [{ p: it.a, set: (q) => ({ a: q }) }, { p: it.b, set: (q) => ({ b: q }) }];
  // A kind whose records are looked at first, so that a broken one is skipped and not an error.
  function kind(id, ok, o) {
    const safe = (fn, none) => (it, ...more) => (ok(it) ? fn(it, ...more) : none);
    const map = (it, at, k, more) => Object.assign(o.map(it, at, k, more), it.dash && k !== 1 && { dash: it.dash.map((n) => len(n * k)) });
    V.items.kind(id, Object.assign({}, o, { points: safe(o.points, []), prims: safe(o.prims, []), snaps: safe(o.snaps || (() => []), []), map: safe(map, {}) },
      o.grips && { grips: safe(o.grips, []) }, o.area && { area: safe(o.area, null) }, o.dxf && { dxf: safe(o.dxf, undefined) }));
  }
  const hasTwo = (it) => pt(it.a) && pt(it.b), hasRun = (n) => (it) => Array.isArray(it.pts) && it.pts.length >= n && it.pts.every(pt), round = (it) => pt(it.c) && it.r > 0;

  kind('line', hasTwo, {
    name: 'Line', layer: 'A-DETL', points: (it) => [it.a, it.b], map: two,
    prims: (it) => [{ k: 'path', pts: [it.a, it.b], dash: it.dash }],
    snaps: (it) => [{ p: it.a, as: 'end' }, { p: it.b, as: 'end' }, { p: G.mid(it.a, it.b), as: 'middle' }],
    grips: twoGrips, dxf: (it, w) => w.line(it.a, it.b),
  });
  kind('poly', hasRun(2), {
    name: 'Polyline', layer: 'A-DETL', points: (it) => it.pts, map: (it, at) => ({ pts: it.pts.map(at) }),
    prims: (it) => [{ k: 'path', pts: it.pts, closed: !!it.closed, dash: it.dash }],
    snaps: (it) => it.pts.map((p, i) => ({ p, as: it.closed || (i && i < it.pts.length - 1) ? 'corner' : 'end' })).concat(middles(it.pts, it.closed)),
    grips: (it) => it.pts.map((p, i) => ({ p, set: (q) => ({ pts: swap(it.pts, i, q) }) })),
    dxf: (it, w) => w.poly(it.pts, !!it.closed),
  });

  // The four corners of a rectangle, from `at` round by its width.
  const corners = (it) => { const a = (it.angle || 0) / DEG, x = [Math.cos(a), Math.sin(a)], y = [-x[1], x[0]], p = (u, v) => G.add(it.at, G.add(G.mul(x, u), G.mul(y, v)));
    return [p(0, 0), p(it.w, 0), p(it.w, it.h), p(0, it.h)]; };
  // A corner or side dragged to q while the one across from it stays: which = [-1, 0 or 1 along the width, the same down].
  function dragRect(it, [i, j], q) {
    const a = (it.angle || 0) / DEG, [u, v] = G.spin(G.sub(q, it.at), -a),
      span = (k, n, to) => (k < 0 ? [Math.min(to, n), Math.max(to, n)] : k > 0 ? [Math.min(0, to), Math.max(0, to)] : [0, n]);
    const [u0, u1] = span(i, it.w, u), [v0, v1] = span(j, it.h, v);
    return { at: G.round(G.add(it.at, G.spin([u0, v0], a))), w: len(u1 - u0), h: len(v1 - v0) };
  }
  const ROUND = [[-1, -1], [1, -1], [1, 1], [-1, 1]], SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  kind('rect', (it) => pt(it.at) && it.w > 0 && it.h > 0, {
    name: 'Rectangle', layer: 'A-DETL', points: corners,
    // mirrored: it starts from its other upper corner
    map(it, at, k, o) { const c = corners(it).map(at), [p, q] = o.flip ? [c[1], c[0]] : c; return { at: p, w: len(it.w * k), h: len(it.h * k), angle: deg(G.angle(p, q)) }; },
    prims: (it) => [{ k: 'path', pts: corners(it), closed: true, dash: it.dash }],
    snaps: (it) => { const c = corners(it); return c.map((p) => ({ p, as: 'corner' })).concat(middles(c, true), { p: G.mid(c[0], c[2]), as: 'centre' }); },
    grips(it) {
      const c = corners(it), drag = (w) => (q) => dragRect(it, w, q);
      return ROUND.map((w, i) => ({ p: c[i], set: drag(w) })).concat(SIDES.map((w, i) => ({ p: G.mid(c[i], c[(i + 1) % 4]), side: true, set: drag(w) })));
    },
    dxf: (it, w) => w.poly(corners(it), true),
  });
  kind('circle', round, {
    name: 'Circle', layer: 'A-DETL', points: (it) => [it.c], map: (it, at, k) => ({ c: at(it.c), r: len(it.r * k) }),
    prims: (it) => [{ k: 'arc', c: it.c, r: it.r, from: 0, to: G.TAU, dash: it.dash }],
    snaps: (it) => [{ p: it.c, as: 'centre' }].concat([0, 1, 2, 3].map((i) => ({ p: G.at(it.c, it.r, i * Math.PI / 2), as: 'quarter' }))),
    grips: (it) => [0, 1, 2, 3].map((i) => ({ p: G.at(it.c, it.r, i * Math.PI / 2), set: (q) => ({ r: len(G.dist(it.c, q)) }) })),
    dxf: (it, w) => w.circle(it.c, it.r),
  });
  const through = (a, m, b, it) => { const q = G.arcThrough(a, m, b);
    return q ? { c: G.round(q.c), r: len(q.r), from: G.r4(q.from), to: G.r4(q.to) } : { c: it.c, r: it.r, from: it.from, to: it.to }; };
  kind('arc', (it) => round(it) && Number.isFinite(it.from) && Number.isFinite(it.to), {
    name: 'Arc', layer: 'A-DETL', points: (it) => [it.c, G.at(it.c, it.r, it.from), G.at(it.c, it.r, it.to)],
    map(it, at, k, o) {                              // seen in a mirror it runs the other way, so its ends change places
      const run = it.to - it.from, s = (o.flip === 'u' ? Math.PI - it.to : o.flip === 'v' ? -it.to : it.from) + (o.turn || 0), from = G.turnOf(s);
      return { c: at(it.c), r: len(it.r * k), from, to: from + run };
    },
    prims: (it) => [{ k: 'arc', c: it.c, r: it.r, from: it.from, to: it.to, dash: it.dash }],
    snaps: (it) => [{ p: G.at(it.c, it.r, it.from), as: 'end' }, { p: G.at(it.c, it.r, it.to), as: 'end' }, { p: G.at(it.c, it.r, (it.from + it.to) / 2), as: 'middle' },
      { p: it.c, as: 'centre' }],
    grips: (it) => { const p = [it.from, (it.from + it.to) / 2, it.to].map((a) => G.at(it.c, it.r, a));
      return p.map((q, i) => ({ p: q, set: (to) => through(...swap(p, i, to), it) })); },
    dxf: (it, w) => (it.to - it.from >= G.TAU - 1e-6 ? w.circle(it.c, it.r) : w.arc(it.c, it.r, it.from, it.to)),
  });

  // Words stay level when they are turned or mirrored: their box goes round by its middle.
  kind('text', (it) => pt(it.at) && typeof it.text === 'string', {
    name: 'Text', layer: 'A-ANNO-TEXT', points: (it) => [it.at].concat(it.leader || []),
    map(it, at, k) {
      const b = A.words(it).box, m = at([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k;
      return Object.assign({ at: G.round([m[0] - w / 2, m[1] - h / 2]), h: len((it.h || 1) * k) }, it.width && { width: len(it.width * k) },
        it.leader && { leader: it.leader.map(at) });
    },
    prims: A.textPrims, area: (it) => { const [a, b, c, d] = A.words(it).box, g = (it.h || 1) * 0.3; return [[a - g, b - g], [c + g, b - g], [c + g, d + g], [a - g, d + g]]; },
    grips(it) {
      const w = A.words(it), out = (it.leader || []).map((p, i) => ({ p, set: (q) => ({ leader: swap(it.leader, i, q) }) }));
      return out.concat({ p: [w.box[2], (w.box[1] + w.box[3]) / 2], side: true, set: (q) => ({ width: Math.max(G.r4(q[0] - it.at[0]), (it.h || 1) * 2) }) });
    },
    dxf: (it, w) => w.words(it),
  });

  const runOf = (it) => (it.mode === 'ortho' ? it.orient || A.orientOf(it.a, it.b, it.at) : null);
  kind('dim', (it) => hasTwo(it) && pt(it.at) && (it.mode !== 'angular' || pt(it.vertex)), {
    name: 'Dimension', layer: 'A-ANNO-DIMS', points: (it) => [it.a, it.b, it.at].concat(it.vertex ? [it.vertex] : []),
    map(it, at, k, o) {
      const run = runOf(it), quarters = (o.turn || 0) / (Math.PI / 2), square = Math.abs(quarters - Math.round(quarters)) < 1e-4;
      const out = { a: at(it.a), b: at(it.b), at: at(it.at), h: len((it.h || 1) * k) };
      if (it.vertex) out.vertex = at(it.vertex);
      if (run && square) out.orient = Math.round(quarters) % 2 ? (run === 'v' ? 'h' : 'v') : run;
      // it still says the same length
      if (run && !square) Object.assign(out, { mode: 'aligned', orient: undefined, b: at(run === 'h' ? [it.b[0], it.a[1]] : [it.a[0], it.b[1]]) });
      return out;
    },
    prims: A.dimPrims,
    grips: (it) => ['a', 'b', 'at', 'vertex'].filter((f) => it[f]
      && (f !== 'vertex' || it.mode === 'angular')).map((f) => ({ p: f === 'at' && it.mode !== 'angular' ? G.mid(...A.dimLine(it)) : it[f], set: (q) => ({ [f]: q }) })),
    dxf: (it, w) => w.dim(it),
  });
  kind('hatch', hasRun(3), {
    name: 'Hatch', layer: 'A-DETL-PATT', points: (it) => it.pts,
    map: (it, at, k, o) => Object.assign({ pts: it.pts.map(at), angle: deg((it.angle || 0) / DEG * (o.flip ? -1 : 1) + (o.turn || 0)) },
      it.spacing && { spacing: len(it.spacing * k) }, it.h && { h: len(it.h * k) }),
    prims: (it, px) => V.hatches.prims(it, px), area: (it) => it.pts,
    snaps: (it) => (it.pts.length < 40 ? it.pts.map((p) => ({ p, as: 'corner' })) : []),
    grips: (it) => (it.pts.length <= 24 ? it.pts.map((p, i) => ({ p, set: (q) => ({ pts: swap(it.pts, i, q) }) })) : []),
    dxf: (it, w) => w.hatch(it),
  });
  kind('measure', hasTwo, {
    name: 'Measurement', layer: 'A-ANNO-NPLT', points: (it) => [it.a, it.b], map: (it, at, k) => Object.assign(two(it, at), it.h && { h: len(it.h * k) }),
    prims: A.measurePrims, grips: twoGrips,
  });
  kind('cutline', hasTwo, {
    name: 'Section line', layer: 'A-ANNO-SYMB', points: (it) => [it.a, it.b],
    map: (it, at, k, o) => Object.assign(two(it, at), it.h && { h: len(it.h * k) }, o.flip && { flip: !it.flip }),
    prims: A.cutPrims, snaps: (it) => [{ p: it.a, as: 'end' }, { p: it.b, as: 'end' }], grips: twoGrips,
  });

  V.drafting = { corners, dragRect, through, runOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
