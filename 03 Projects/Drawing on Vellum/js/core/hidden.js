/* Drawing on Vellum: the lines of the model that can be seen, for files that have lines only and cannot cover one shape with
   another. V.hidden.lines(shapes) takes the outlines of V.views.shapes and gives [[x, y], [x, y], ...] runs: what lies
   behind a nearer shape is left out, and so are the seams inside one part. Pure (tests/test_dxf.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./geometry.js');
  const G = V.geo, key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, seam = (id, a, b) => `${id}|${[key(a), key(b)].sort().join('|')}`;
  const boxOf = (pts) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  const rings = (s) => [s.pts, s.hole].filter((r) => r && r.length > 2);
  const edges = (ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
  // Where along a to b, from 0 to 1, it crosses the edge p to q.
  function cross(a, b, p, q) {
    const r = G.sub(b, a), s = G.sub(q, p), d = G.cross(r, s);
    if (Math.abs(d) < 1e-9) return null;
    const t = G.cross(G.sub(p, a), s) / d, u = G.cross(G.sub(p, a), r) / d;
    return t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6 ? t : null;
  }
  const covers = (s, p) => p[0] > s.box[0] + 1e-4 && p[0] < s.box[2] - 1e-4 && p[1] > s.box[1] + 1e-4 && p[1] < s.box[3] - 1e-4 && G.inside(p, s.pts)
    && !(s.hole && G.inside(p, s.hole))
    && edges(s.pts).every(([a, b]) => G.toSegment(p, a, b) > 1e-4);
  function seen(a, b, over) {                        // the pieces of a to b that nothing in front covers
    const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1])], hi = [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    const near = over.filter((s) => s.box[0] < hi[0] + 1e-6 && s.box[2] > lo[0] - 1e-6 && s.box[1] < hi[1] + 1e-6 && s.box[3] > lo[1] - 1e-6);
    if (!near.length) return [[a, b]];
    const cuts = [0, 1];
    for (const s of near) for (const ring of rings(s)) for (const [p, q] of edges(ring)) { const t = cross(a, b, p, q); if (t !== null) cuts.push(t); }
    cuts.sort((x, y) => x - y);
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], out = [];
    for (let i = 1; i < cuts.length; i++) {
      if (cuts[i] - cuts[i - 1] < 1e-9 || near.some((s) => covers(s, at((cuts[i] + cuts[i - 1]) / 2)))) continue;
      const last = out[out.length - 1];
      if (last && last[1] === cuts[i - 1]) last[1] = cuts[i]; else out.push([cuts[i - 1], cuts[i]]);
    }
    return out.map(([s, e]) => [s ? at(s) : a, e === 1 ? b : at(e)]);
  }
  function lines(shapes) {
    const list = shapes.map((s) => Object.assign({ box: boxOf(s.pts) }, s)).sort((a, b) => a.near - b.near), times = new Map(), out = [];
    for (const s of list) for (const r of rings(s)) for (const [a, b] of edges(r)) { const k = seam(s.id, a, b); times.set(k, (times.get(k) || 0) + 1); }
    list.forEach((s, i) => {
      const over = list.slice(i + 1);
      for (const ring of rings(s)) {
        const runs = [];
        for (const [a, b] of edges(ring)) {
          if (times.get(seam(s.id, a, b)) > 1) continue;
          for (const [p, q] of seen(a, b, over)) { const last = runs[runs.length - 1]; if (last && last[last.length - 1] === p) last.push(q); else runs.push([p, q]); }
        }
        const first = runs[0], last = runs[runs.length - 1];
        if (runs.length > 1 && last[last.length - 1] === first[0]) { runs.pop(); runs[0] = last.concat(first.slice(1)); }
        out.push(...runs);
      }
    });
    return out;
  }
  V.hidden = { lines };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
