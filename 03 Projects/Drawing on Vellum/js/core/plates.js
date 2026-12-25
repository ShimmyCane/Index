/* Drawing on Vellum: the plates laid on a sheet: the erasing shield, a 45 and a 30-60 triangle, a French curve. A plate lies
   at { kind, sheet, u, v: its middle, w: its width in inches, a: its turn, over: turned over }. Its shape is in units of its
   own, 100 across, centred on 0,0, with y down. Moving, turning and sizing are in core/shield.js. Pure (tests/test_plates.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./geometry.js'); require('./shield.js'); }
  const G = V.geo, half = 50 / Math.sqrt(3);
  // A smooth closed line through points.
  function smooth(pts, n) {
    const at = (i) => pts[(i + pts.length) % pts.length], out = [];
    pts.forEach((p1, i) => {
      const p0 = at(i - 1), p2 = at(i + 1), p3 = at(i + 2);
      for (let k = 0; k < n; k++) {
        const t = k / n, f = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
          + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
        out.push([f(0), f(1)]);
      }
    });
    return out;
  }
  const right = (h) => [[-50, h], [50, h], [-50, -h]];
  // The same triangle inside it, d in from every side.
  function inner(h, d) {
    const l = Math.hypot(100, 2 * h), r = (100 * 2 * h) / (100 + 2 * h + l), c = [-50 + r, h - r], k = 1 - d / r;
    return right(h).map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
  }
  const CURVE = smooth([[-48, 20], [-50, 8], [-43, -4], [-30, -9], [-12, -13], [8, -20], [24, -28], [38, -29], [48, -20], [49, -6], [41, 5], [29, 8], [20, 3], [13, 4], [10, 13],
    [2, 22], [-14, 27], [-32, 30], [-43, 28]], 14);
  // line: its outer edge; holes: openings that are edges too; corners: where its three handles are, away from the middle.
  const KINDS = {
    shield: { name: 'Erasing shield', line: [[-50, -31], [50, -31], [50, 31], [-50, 31]], holes: [], corners: { turn: [50, -31], size: [50, 31], close: [-50, -31] } },
    t45: { name: '45 triangle', line: right(50), holes: [inner(50, 13)], corners: { turn: [50, 50], size: [-50, 50], close: [-50, -50] } },
    t30: { name: '30-60 triangle', line: right(half), holes: [inner(half, 10)], corners: { turn: [50, half], size: [-50, half], close: [-50, -half] } },
    curve: { name: 'French curve', line: CURVE, holes: [smooth([[26, -14], [33, -18], [39, -14], [37, -7], [29, -5]], 10)],
      corners: { turn: [50, -24], size: [44, 14], close: [-50, 26] } },
  };
  const over = (l, q) => (l.over ? [-q[0], q[1]] : q), local = (l, p) => over(l, V.shield.local(l, p)), out = (l, q) => V.shield.out(l, over(l, q));
  // Is a point on the plate itself, not in an opening?
  const on = (l, p) => { const k = KINDS[l.kind], q = local(l, p); return G.inside(q, k.line) && !k.holes.some((h) => G.inside(q, h)); };
  const rings = (l) => [KINDS[l.kind].line].concat(KINDS[l.kind].holes).map((r) => r.map((q) => out(l, q)));
  function nearest(run, p) {
    let best = null;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], t = Math.max(0, Math.min(1, G.foot(p, a, b).t)), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = G.dist(p, q);
      if (!best || d < best.d) best = { d, q };
    }
    return best;
  }
  // The edge near a point, as a line to draw along: one side of a triangle, or all round a curve. Null when none is near.
  function edge(l, p, reach) {
    if (l.kind === 'shield') return null;
    let best = null;
    for (const ring of rings(l)) {
      const shut = ring.concat([ring[0]]), runs = l.kind === 'curve' ? [shut] : ring.map((q, i) => [q, shut[i + 1]]);
      for (const run of runs) { const { d } = nearest(run, p); if (d <= reach && (!best || d < best.d)) best = { d, run }; }
    }
    return best;
  }
  const along = (guide, p) => nearest(guide.run, p).q.slice();
  V.platework = { KINDS, on, out, local, rings, edge, along };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
