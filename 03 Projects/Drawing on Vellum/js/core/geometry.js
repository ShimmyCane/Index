/* Drawing on Vellum: points, lines and closed shapes on a sheet, [u, v] in inches, v down. What every drafting file
   shares: clipping, crossings, straightening, smoothing, thinning, and rubbing out part of a line. Pure
   (tests/test_drafting.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TAU = 2 * Math.PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1]); return l ? [a[0] / l, a[1] / l] : [1, 0]; };
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const spin = (p, a, about) => { const c = Math.cos(a), s = Math.sin(a), o = about || [0, 0], x = p[0] - o[0], y = p[1] - o[1];
    return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
  const turnOf = (a) => ((a % TAU) + TAU) % TAU;                 // the same angle, 0 to a full turn
  const r4 = (n) => Math.round(n * 10000) / 10000 + 0, round = (p) => [r4(p[0]), r4(p[1])].concat(p.slice(2));

  // The foot of p on the line through a and b: { p, t } where t is 0 at a and 1 at b.
  function foot(p, a, b) {
    const d = sub(b, a), l = dot(d, d), t = l ? dot(sub(p, a), d) / l : 0;
    return { p: add(a, mul(d, t)), t };
  }
  function toSegment(p, a, b) { const t = Math.max(0, Math.min(1, foot(p, a, b).t)); return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  // How near a point is to a run of points.
  function distance(p, pts) {
    if (pts.length === 1) return dist(p, pts[0]);
    let least = Infinity;
    for (let i = 1; i < pts.length; i++) least = Math.min(least, toSegment(p, pts[i - 1], pts[i]));
    return least;
  }
  // Where two pieces of line cross, or null. free: true lets them run on past their ends.
  function crossing(a, b, c, d, free) {
    const r = sub(b, a), s = sub(d, c), k = cross(r, s);
    if (Math.abs(k) < 1e-12) return null;
    const t = cross(sub(c, a), s) / k, q = cross(sub(c, a), r) / k, e = 1e-9;
    return free || (t >= -e && t <= 1 + e && q >= -e && q <= 1 + e) ? add(a, mul(r, t)) : null;
  }
  function boxOf(pts) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
    return pts.length ? b : null;
  }
  const area = (poly) => poly.reduce((s, a, i) => s + cross(a, poly[(i + 1) % poly.length]), 0) / 2;
  function inside(p, poly) {
    let on = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) on = !on;
    }
    return on;
  }
  // The parts of the line o + t * d that lie inside the polygon: [[t0, t1], ...]. d has length 1.
  function spans(poly, o, d) {
    const ts = [];
    for (let i = 0; i < poly.length; i++) {
      const p = sub(poly[i], o), q = sub(poly[(i + 1) % poly.length], o), a = cross(d, p), b = cross(d, q);
      if ((a > 0) !== (b > 0)) { const k = a / (a - b); ts.push(dot(d, p) + (dot(d, q) - dot(d, p)) * k); }
    }
    ts.sort((x, y) => x - y);
    return ts.flatMap((t, i) => (i % 2 || i + 1 >= ts.length ? [] : [[t, ts[i + 1]]]));
  }
  // The pieces of a run of points that lie inside the polygon.
  function clipRun(pts, poly) {
    const out = [];
    let run = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = dist(a, b);
      if (!l) continue;
      const d = mul(sub(b, a), 1 / l);
      for (const [s, e] of spans(poly, a, d)) {
        const t0 = Math.max(0, s), t1 = Math.min(l, e);
        if (t1 - t0 < 1e-7) continue;
        const from = t0 ? add(a, mul(d, t0)) : a, to = t1 === l ? b : add(a, mul(d, t1));
        if (run && t0 === 0 && run[run.length - 1] === a) run.push(to); else { run = [from, to]; out.push(run); }
      }
    }
    return out;
  }

  // ---------- lines as they are drawn ----------------------------------------------------------------
  // Turned to the nearest `step` degrees when within `give` of it. The length is kept.
  function straight(a, b, step, give) {
    const l = dist(a, b), s = (step || 15) * Math.PI / 180, was = angle(a, b), to = Math.round(was / s) * s;
    return l && Math.abs(was - to) <= (give === undefined ? 5 : give) * Math.PI / 180 ? at(a, l, to) : b.slice(0, 2);
  }
  // Straight across or straight up, whichever is nearer, as an ortho lock does.
  const square = (a, b) => (Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [b[0], a[1]] : [a[0], b[1]]);
  // Even steps along a line.
  function even(pts, n) {
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + dist(pts[i - 1], pts[i]));
    const all = run[run.length - 1];
    let j = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      const d = all * i / n;
      while (j < pts.length - 2 && run[j + 1] < d) j++;
      const t = Math.min(1, (d - run[j]) / (run[j + 1] - run[j] || 1)), a = pts[j], b = pts[j + 1];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  }
  // A shaky line made fair, as along a French curve: each point is averaged with its neighbours. The ends stay.
  function smooth(pts) {
    if (pts.length < 4) return pts.map((p) => p.slice());
    let out = even(pts, Math.min(64, Math.max(12, pts.length)));
    for (let k = 0; k < 14; k++) out = out.map((p, i) => (i && i < out.length - 1
      ? [(out[i - 1][0] + 2 * p[0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * p[1] + out[i + 1][1]) / 4] : p));
    return out.map((p) => [p[0], p[1], 0.5]);
  }
  // Fewer points for the same line (Douglas and Peucker): none is further than `off` from where it was.
  function thin(pts, off) {
    if (pts.length < 3) return pts.slice();
    const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = 1;
    while (todo.length) {
      const [a, b] = todo.pop();
      let far = off, k = 0;
      for (let i = a + 1; i < b; i++) { const d = toSegment(pts[i], pts[a], pts[b]); if (d > far) { far = d; k = i; } }
      if (k) { keep[k] = 1; todo.push([a, k], [k, b]); }
    }
    return pts.filter((p, i) => keep[i]);
  }
  const thinRing = (pts, off) => {                   // the same for a closed ring
    const h = Math.floor(pts.length / 2);
    return pts.length < 4 ? pts : thin(pts.slice(0, h + 1), off).slice(0, -1).concat(thin(pts.slice(h).concat([pts[0]]), off).slice(0, -1));
  };
  // What is left of a line after rubbing within r of p. only(q): just what this lets through (the shield), looked at
  // every `step` inches. null when nothing was touched; [] when nothing is left.
  function rub(pts, p, r, only, step) {
    if (distance(p, pts) >= r) return null;
    const away = (q) => dist(q, p) < r && (!only || only(q)), fine = [], grain = Math.min(r / 4, step || r);
    pts.forEach((b, i) => {
      const a = pts[i - 1], n = a ? Math.min(400, Math.ceil(dist(a, b) / grain)) : 0;
      if (a && toSegment(p, a, b) < r) for (let k = 1; k < n; k++) fine.push({ p: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n].concat(b.slice(2)), made: true });
      fine.push({ p: b });
    });
    if (!fine.some((q) => away(q.p))) return null;
    const runs = [[]];
    for (const q of fine) if (away(q.p)) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push(q);
    return runs.filter((k) => k.length > 1).map((k) => k.filter((q, i) => !q.made || !i || i === k.length - 1).map((q) => round(q.p)));
  }

  // ---------- arcs -----------------------------------------------------------------------------------
  // The arc from a through m to b: { c, r, from, to } with to > from; null when the three are in line.
  function arcThrough(a, m, b) {
    const d = 2 * cross(sub(m, a), sub(b, a));
    if (Math.abs(d) < 1e-9 * Math.max(1, dist(a, b) ** 2)) return null;
    const p = sub(m, a), q = sub(b, a), pp = dot(p, p), qq = dot(q, q);
    const c = [a[0] + (q[1] * pp - p[1] * qq) / d, a[1] + (p[0] * qq - q[0] * pp) / d], r = dist(c, a);
    const s = angle(c, a), run = turnOf(angle(c, b) - s), way = turnOf(angle(c, m) - s) <= run;
    return way ? { c, r, from: s, to: s + run } : { c, r, from: s + run, to: s + TAU };
  }
  const onArc = (q, a) => q.to - q.from >= TAU - 1e-9 || turnOf(a - q.from) <= q.to - q.from + 1e-9;

  V.geo = {
    TAU, add, sub, mul, dot, cross, dist, mid, unit, angle, at, spin, turnOf, r4, round, foot, toSegment, distance, crossing, boxOf, area, inside,
    spans, clipRun, straight, square, even, smooth, thin, thinRing, rub, arcThrough, onArc,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
