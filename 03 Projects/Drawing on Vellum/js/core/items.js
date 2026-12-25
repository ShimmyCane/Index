/* Drawing on Vellum: what lies on a sheet. Each kind of item says, once, how it is drawn, touched, moved and snapped to.
   The screen, the PDF, the DXF file and the AI all read the same primitives, so they always agree.

   V.items.kind('circle', {
     name: 'Circle', layer: 'A-DETL',               // a CAD layer name
     points: (it) => [it.c],                         // its own points, [u, v] in sheet inches
     map: (it, at, k, o) => ({ c: at(it.c), r: it.r * k }),   // fields after a move: at() maps a point, k is the size change,
                                                     //   o.turn the angle turned (radians), o.flip a mirror
     prims: (it, px) => [{ k: 'arc', c: it.c, r: it.r, from: 0, to: 2 * Math.PI }],   // px: inches on one screen pixel
     snaps: (it) => [{ p: it.c, as: 'centre' }],     // as: 'end', 'middle', 'centre', 'corner', 'quarter'
     grips: (it) => [{ p, set: (q) => fields }],     // optional: points to drag, and what that changes
     area: (it) => polygon | null,                   // optional: a touch inside picks it
     dxf: (it, w) => {},                             // optional: a real CAD entity; without it the primitives are written
   });
   Primitives: { k: 'path', pts, closed, fill, stroke: false, width, dash }   { k: 'arc', c, r, from, to, width }  (radians, v down)
     { k: 'text', at, text, h, align, angle, bold, plain }                    { k: 'dot', c, r }
     width is times the usual line; color is a name in COLORS or #rrggbb and wins over the item's own.
   Every item may have: color, weight ('w1'..'w4'), layer, group, z, pen, back (true: shading on the back). Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLORS = {
    pencil: '#b5402f', black: '#14171a', red: '#d1342b', blue: '#2456c7', green: '#1f8a4c', orange: '#e8741c', purple: '#6a3bb5', magenta: '#c81e8c', grey: '#808080',
  };
  const WEIGHTS = { w1: 0.5, w2: 1, w3: 1.8, w4: 3 };
  const kinds = new Map();
  const none = { name: 'Something newer', layer: '0', points: () => [], map: () => ({}), prims: () => [], snaps: () => [] };
  const of = (it) => kinds.get(it.kind) || none;      // an item from a later version is kept, and not shown

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function toSegment(p, a, b) {
    const du = b[0] - a[0], dv = b[1] - a[1], len = du * du + dv * dv;
    const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * du + (p[1] - a[1]) * dv) / len)) : 0;
    return Math.hypot(p[0] - a[0] - t * du, p[1] - a[1] - t * dv);
  }
  function inside(p, poly) {
    let on = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) on = !on;
    }
    return on;
  }
  // An arc as points close enough for `px` inches a pixel.
  function arcPoints(q, px) {
    const run = q.to - q.from, n = Math.max(6, Math.min(180, Math.ceil(Math.abs(run) * Math.sqrt(q.r / Math.max(px || q.r / 200, 1e-6)) / 2)));
    return Array.from({ length: n + 1 }, (_, i) => { const a = q.from + run * i / n; return [q.c[0] + q.r * Math.cos(a), q.c[1] + q.r * Math.sin(a)]; });
  }
  // The four corners of a line of words. Capitals are about 0.62 of their height wide.
  function textBox(q) {
    const lines = String(q.text).split('\n'), wide = Math.max(...lines.map((l) => l.length)) * q.h * 0.62, high = q.h * (1.3 * (lines.length - 1) + 1);
    const x = q.align === 'middle' ? -wide / 2 : q.align === 'end' ? -wide : 0, c = Math.cos(q.angle || 0), s = Math.sin(q.angle || 0);
    return [[x, -q.h], [x + wide, -q.h], [x + wide, high - q.h], [x, high - q.h]].map(([a, b]) => [q.at[0] + a * c - b * s, q.at[1] + a * s + b * c]);
  }
  // Where an item is: open or closed runs of points, and areas a touch can land in.
  function shape(it) {
    const paths = [], areas = [];
    for (const q of of(it).prims(it, 0)) {
      if (q.k === 'path') { paths.push(q.closed ? q.pts.concat([q.pts[0]]) : q.pts); if (q.fill && q.pts.length > 2) areas.push(q.pts); }
      else if (q.k === 'arc') paths.push(arcPoints(q));
      else if (q.k === 'dot') paths.push([q.c]);
      else if (q.k === 'text') areas.push(textBox(q));
    }
    const own = of(it).area && of(it).area(it);
    if (own) areas.push(own);
    return { paths, areas };
  }
  const cache = new WeakMap();                       // items never change, so what is worked out from one is kept
  const shapeOf = (it) => { let s = cache.get(it); if (!s) { s = shape(it); cache.set(it, s); } return s; };
  // [u0, v0, u1, v1], or null for nothing.
  function box(it) {
    const s = shapeOf(it), out = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of s.paths.concat(s.areas).flat()) {
      out[0] = Math.min(out[0], p[0]); out[1] = Math.min(out[1], p[1]);
      out[2] = Math.max(out[2], p[0]); out[3] = Math.max(out[3], p[1]);
    }
    return out[0] === Infinity ? null : out;
  }
  function bounds(list) {
    return list.map(box).filter(Boolean).reduce((a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b), null);
  }
  // Inches from p to the item: 0 inside its words or its area.
  function near(it, p) {
    const s = shapeOf(it);
    if (s.areas.some((a) => inside(p, a))) return 0;
    let least = Infinity;
    for (const run of s.paths) {
      if (run.length === 1) least = Math.min(least, dist(p, run[0]));
      for (let i = 1; i < run.length; i++) least = Math.min(least, toSegment(p, run[i - 1], run[i]));
    }
    return least;
  }
  const r4 = (n) => Math.round(n * 10000) / 10000;
  // The item moved, turned, resized or mirrored. o: { du, dv, about, turn, k, flip: 'u' | 'v' }. A new item.
  function transform(it, o) {
    const { du = 0, dv = 0, about = [0, 0], turn = 0, k = 1, flip } = o, c = Math.cos(turn), s = Math.sin(turn);
    const at = (p) => {
      const a = (p[0] - about[0]) * k * (flip === 'u' ? -1 : 1), b = (p[1] - about[1]) * k * (flip === 'v' ? -1 : 1);
      return [r4(about[0] + a * c - b * s + du), r4(about[1] + a * s + b * c + dv)].concat(p.slice(2));
    };
    return Object.assign({}, it, of(it).map(it, at, k, { turn, flip }));
  }
  const layerOf = (it) => it.layer || of(it).layer || '0';
  const colorOf = (it) => COLORS[it.color] || (/^#[0-9a-f]{6}$/i.test(it.color || '') ? it.color : null);

  V.items = {
    COLORS, WEIGHTS,
    kind(id, o) { if (kinds.has(id)) throw new Error(`there are two kinds ${id}`); kinds.set(id, Object.assign({ snaps: () => [] }, o)); },
    of, known: (id) => kinds.has(id), kinds: () => [...kinds.keys()], prims: (it, px) => of(it).prims(it, px || 0), snaps: (it) => of(it).snaps(it),
    grips: (it) => (of(it).grips ? of(it).grips(it) : []),
    shape: shapeOf, box, bounds, near, transform, layerOf, colorOf, arcPoints, textBox, inside, dist, toSegment,
  };

  // ---------- the two that everything needs; the rest are in core/drafting.js -------------------------------
  // A drawn line: { pts: [[u, v, pressure]], pen, at (ms), take, straight (its corners are not rounded) }.
  V.items.kind('ink', {
    name: 'Line drawn by hand', layer: 'V-SKETCH',
    points: (it) => it.pts, map: (it, at) => ({ pts: it.pts.map(at) }),
    prims: (it) => [{ k: 'path', pts: it.pts, ink: true }],
    snaps: (it) => (it.pts.length > 1 ? [{ p: it.pts[0].slice(0, 2), as: 'end' }, { p: it.pts[it.pts.length - 1].slice(0, 2), as: 'end' }] : []),
  });
  // A picture under the lines: { u, v, w, h, media, opacity, name, scale }. Painted by board/, not as a primitive.
  V.items.kind('picture', {
    name: 'Picture', layer: 'X-IMAGE',
    points: (it) => [[it.u, it.v], [it.u + it.w, it.v + it.h]],
    map: (it, at, k) => { const [u, v] = at([it.u, it.v]); return { u, v, w: r4(it.w * k), h: r4(it.h * k) }; },
    prims: () => [], area: (it) => [[it.u, it.v], [it.u + it.w, it.v], [it.u + it.w, it.v + it.h], [it.u, it.v + it.h]],
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
