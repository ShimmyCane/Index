/* Drawing on Vellum: where a point jumps to. V.snap.set(items, more) gathers what can be snapped to, once;
   V.snap.find(set, p, o) gives the point to use: { p, as, name, from }, or { p } when there is nothing near.
   In order: a point of the drawing (an end, corner, crossing, middle, quarter or centre); square to a line; along across,
   up or 45 degrees from the last point, stopping where that meets a line; on a line; the grid. Pure (tests/test_snap.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./geometry.js'); }
  const G = V.geo, I = V.items;
  const NAMES = { end: 'End', corner: 'Corner', centre: 'Centre', cross: 'Crossing', middle: 'Middle', quarter: 'Quarter point', square: 'Square to it',
    across: 'Straight across', up: 'Straight up', diagonal: '45 degrees', on: 'On the line', grid: 'Grid' };
  // Of two points about as near, the better sort wins: its distance counts for less.
  const PULL = { end: 1, corner: 1, cross: 0.92, middle: 0.85, quarter: 0.8, centre: 0.8 };
  const RAYS = [['across', [1, 0]], ['up', [0, 1]], ['diagonal', [Math.SQRT1_2, Math.SQRT1_2]], ['diagonal', [Math.SQRT1_2, -Math.SQRT1_2]]];
  const least = (list) => list.reduce((m, q) => (q.d < m.d ? q : m));

  function runOf(it) {                               // the straight lines of an item, as one run of points
    if (['line', 'measure', 'cutline'].includes(it.kind)) return it.a && it.b ? [it.a, it.b] : [];
    if (it.kind === 'ink') return it.pts.length === 2 ? it.pts : [];      // drawn along the triangle
    if (!['poly', 'rect', 'hatch'].includes(it.kind)) return [];
    const pts = I.of(it).points(it);
    return !pts.length || (it.kind === 'hatch' && pts.length > 40) ? [] : it.closed || it.kind !== 'poly' ? pts.concat([pts[0]]) : pts;
  }
  // more: closed runs of points that are not items, such as the model's outlines under the drawing.
  function set(items, more) {
    const points = [], segs = [], rounds = [];
    for (const it of items) {
      if (it.back) continue;
      for (const s of I.snaps(it)) points.push({ p: s.p, as: s.as, id: it.id });
      if (it.kind === 'circle' || it.kind === 'arc') for (const q of I.prims(it)) rounds.push({ q, id: it.id });
      runOf(it).forEach((p, i, all) => { if (i && G.dist(all[i - 1], p) > 1e-6) segs.push({ a: all[i - 1], b: p, id: it.id }); });
    }
    for (const pts of more || []) pts.forEach((p, i) => {
      const n = pts[(i + 1) % pts.length];
      points.push({ p, as: 'corner' });
      if (G.dist(p, n) < 1e-6) return;
      segs.push({ a: p, b: n });
      if (pts.length < 16) points.push({ p: G.mid(p, n), as: 'middle' });
    });
    return { points, segs, rounds };
  }
  // Where a line crosses a circle or arc, and where two of those cross.
  function onRound(a, b, q) {
    const d = G.unit(G.sub(b, a)), f = G.foot(q.c, a, b).p, h = G.dist(f, q.c), l = G.dist(a, b);
    if (h > q.r) return [];
    const k = Math.sqrt(q.r * q.r - h * h), on = (p) => { const t = G.dot(G.sub(p, a), d); return t >= -1e-9 && t <= l + 1e-9 && G.onArc(q, G.angle(q.c, p)); };
    return [G.add(f, G.mul(d, k)), G.sub(f, G.mul(d, k))].filter(on);
  }
  function roundMeets(q, s) {
    const d = G.dist(q.c, s.c);
    if (!d || d > q.r + s.r || d < Math.abs(q.r - s.r)) return [];
    const a = (q.r * q.r - s.r * s.r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, q.r * q.r - a * a)), u = G.unit(G.sub(s.c, q.c)), m = G.add(q.c, G.mul(u, a)), n = [-u[1], u[0]];
    return [G.add(m, G.mul(n, h)), G.sub(m, G.mul(n, h))].filter((p) => G.onArc(q, G.angle(q.c, p)) && G.onArc(s, G.angle(s.c, p)));
  }
  function crossings(segs, rounds) {
    const out = [];
    segs.forEach((s, i) => {
      for (let j = i + 1; j < segs.length; j++) { const p = G.crossing(s.a, s.b, segs[j].a, segs[j].b); if (p) out.push(p); }
      for (const r of rounds) out.push(...onRound(s.a, s.b, r.q));
    });
    rounds.forEach((r, i) => { for (let j = i + 1; j < rounds.length; j++) out.push(...roundMeets(r.q, rounds[j].q)); });
    return out;
  }

  // o: { r: how near, inches; last: the point drawn from; grid: its step, when shown; skip: a Set of item ids; ortho }
  function find(all, p, o) {
    const { r, last, grid, skip } = o, ortho = !!(o.ortho && last), raw = p.slice(0, 2), own = (q) => !(skip && q.id && skip.has(q.id)), near = [];
    const offer = (q, as) => { const d = G.dist(raw, q); if (d <= r) near.push({ p: q, as, d: d / PULL[as] }); };
    for (const q of all.points) if (own(q)) offer(q.p, q.as);
    const segs = all.segs.filter((s) => own(s) && G.toSegment(raw, s.a, s.b) <= r).slice(0, 24);
    const rounds = all.rounds.filter((s) => own(s) && Math.abs(G.dist(raw, s.q.c) - s.q.r) <= r).slice(0, 12);
    for (const q of crossings(segs, rounds)) offer(q, 'cross');
    const held = ortho && last;
    if (near.length) return finish(least(near), held);
    const soft = (last && (square(raw, segs, last, r) || along(raw, segs, last, r, ortho))) || (!ortho && on(raw, segs, rounds, r));
    if (soft && soft.as !== 'square') { if (!(grid > 0 && soft.free)) return finish(soft); } else if (soft) return finish(soft, held);
    const aim = ortho ? G.square(last, raw) : raw;
    if (grid > 0) return finish({ p: [Math.round(aim[0] / grid) * grid, Math.round(aim[1] / grid) * grid], as: 'grid' }, held);
    return soft ? finish(soft) : { p: G.round(aim) };
  }
  function square(raw, segs, last, r) {
    const out = [];
    for (const s of segs) {
      const f = G.foot(last, s.a, s.b), d = G.dist(raw, f.p);
      if (f.t >= -1e-6 && f.t <= 1 + 1e-6 && G.dist(f.p, last) > r && d <= r) out.push({ p: f.p, as: 'square', from: last, d });
    }
    return out.length ? least(out) : null;
  }
  // free: nothing stops it along its way, so a grid may.
  function along(raw, segs, last, r, ortho) {
    const aim = ortho ? G.square(last, raw) : null;
    for (const [as, d] of ortho ? RAYS.slice(0, 2) : RAYS) {
      const l = G.dot(G.sub(raw, last), d), q = G.add(last, G.mul(d, l));
      if (Math.abs(l) < r * 1.5 || (ortho ? G.dist(q, aim) > 1e-6 : G.dist(q, raw) > r * 0.6)) continue;
      const stops = segs.map((s) => ({ s, c: G.crossing(last, G.add(last, d), s.a, s.b, true) })).filter(({ s, c }) => c && G.toSegment(c, s.a, s.b) < 1e-6
        && G.dist(c, raw) <= r * 1.5);
      return stops.length ? { p: stops[0].c, as, from: last } : { p: q, as, from: last, free: true };
    }
    return null;
  }
  function on(raw, segs, rounds, r) {
    const out = segs.map((s) => G.foot(raw, s.a, s.b)).filter((f) => f.t >= 0 && f.t <= 1).map((f) => f.p).concat(rounds.map((s) => G.at(s.q.c, s.q.r, G.angle(s.q.c, raw))))
      .map((p) => ({ p, as: 'on', d: G.dist(raw, p) })).filter((q) => q.d <= r);
    return out.length ? least(out) : null;
  }
  // With ortho held, what was found still says how far to go, but the line stays square. `mark` is then the point found.
  function finish(q, last) {
    const to = last ? G.square(last, q.p) : q.p;
    return { p: G.round(to), as: q.as, name: NAMES[q.as], from: q.from, mark: last && G.dist(to, q.p) > 1e-6 ? G.round(q.p) : undefined };
  }
  V.snap = { NAMES, set, find };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
