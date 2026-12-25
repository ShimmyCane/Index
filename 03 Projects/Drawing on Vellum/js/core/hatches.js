/* Drawing on Vellum: materials. A hatch is { pts, pattern, angle (degrees, clockwise), spacing (inches between its main
   lines), weight, bare (no edge) }. Each pattern is drawn in the area's own square frame, with 0,0 at its lower left, then
   turned and cut to the area, so it moves, turns and grows with it. Pure (tests/test_hatches.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./geometry.js');
  const G = V.geo, MOST = 1500;                    // more lines than this in one area is a tone, not a pattern

  // The same scatter every time, so a hatch never shimmers.
  function random(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (i, j, salt) => { const x = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- the pen a pattern draws with: q = { w, h, poly, out }. The area is 0..w across and -h..0 up. --------
  const line = (q, pts, width) => { for (const p of G.clipRun(pts, q.poly)) q.out.push({ k: 'path', pts: p, width }); };
  const spot = (q, c, r) => { if (G.inside(c, q.poly)) q.out.push({ k: 'dot', c, r }); };
  // Straight lines at `deg`, s apart, over the area, starting `off` from its lower left corner.
  function rows(q, deg, s, off, width) {
    const a = deg * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]], all = q.poly.map((p) => G.dot(p, n));
    const lo = Math.min(...all), hi = Math.max(...all), o = off || 0;
    for (let k = Math.ceil((lo - o) / s + 1e-6); k * s + o < hi - 1e-6; k++) {
      const from = G.mul(n, k * s + o);
      for (const [t0, t1] of G.spans(q.poly, from, d)) q.out.push({ k: 'path', pts: [G.add(from, G.mul(d, t0)), G.add(from, G.mul(d, t1))], width });
    }
  }
  // Courses of units `long` by `high`, each course half a unit on from the last.
  function bond(q, long, high) {
    rows(q, 0, high, 0);
    for (let r = 0; r * high < q.h; r++) for (let x = r % 2 ? long / 2 : long; x < q.w; x += long) line(q, [[x, -r * high], [x, -(r + 1) * high]]);
  }
  // Slanting lines inside one upright rectangle, s apart.
  function shade(q, x0, y0, x1, y1, s, width) {
    const box = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], d = [Math.SQRT1_2, -Math.SQRT1_2], n = [Math.SQRT1_2, Math.SQRT1_2];
    const all = box.map((p) => G.dot(p, n)), hi = Math.max(...all);
    for (let c = Math.ceil(Math.min(...all) / s) * s; c < hi;
      c += s) for (const [a, b] of G.spans(box, G.mul(n, c), d)) line(q, [G.add(G.mul(n, c), G.mul(d, a)), G.add(G.mul(n, c), G.mul(d, b))], width);
  }
  // Something about once in every square of side s.
  function scatter(q, s, salt, make) {
    for (let i = -1; i * s <= q.w; i++) for (let j = -1; j * s <= q.h;
      j++) make([(i + 0.15 + 0.7 * hash(i, j, salt)) * s, -(j + 0.15 + 0.7 * hash(i, j, salt + 1)) * s], hash(i, j, salt + 2), i, j);
  }

  // ---------- stones: cells round scattered points, worked out once for a tile and laid side by side ----------
  const gap = (a, b, P) => { const x = Math.abs(a[0] - b[0]), y = Math.abs(a[1] - b[1]); return Math.hypot(Math.min(x, P - x), Math.min(y, P - y)); };
  function cutBy(poly, n, c) {                       // what lies on the near side of a line
    const out = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], fa = G.dot(n, a) - c, fb = G.dot(n, b) - c;
      if (fa <= 0) out.push(a);
      if (fa * fb < 0) out.push(G.add(a, G.mul(G.sub(b, a), fa / (fa - fb))));
    });
    return out;
  }
  function cells(P, least, most, joint, seed) {
    const rnd = random(seed), seeds = [];
    for (let n = 0; n < 9000 && seeds.length < 130; n++) { const r = least + (most - least) * rnd(), c = [rnd() * P, rnd() * P];
      if (seeds.every((o) => gap(c, o.c, P) >= r + o.r)) seeds.push({ c, r }); }
    const near = seeds.flatMap((o) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [o.c[0] + i * P, o.c[1] + j * P])));
    return seeds.map(({ c }) => {
      let cell = [[-P, -P], [P, -P], [P, P], [-P, P]].map((p) => G.add(p, c));
      for (const o of near) { const d = G.dist(o, c); if (d > 1e-9 && d < 6 * most) { const n = G.unit(G.sub(o, c)); cell = cutBy(cell, n, G.dot(n, c) + d / 2 - joint / 2); } }
      const size = Math.sqrt(Math.abs(G.area(cell)));
      return G.thinRing(cell, size * 0.09);
    }).filter((c) => c.length > 2);
  }
  const tiles = {};
  const tile = (id, ...how) => tiles[id] || (tiles[id] = cells(...how));      // in units of the spacing
  function stones(q, s, id, P, ...how) {
    const list = tile(id, P, ...how), side = P * s;
    for (let i = -1; i * side < q.w + side; i++) for (let j = -1; j * side < q.h + side; j++) for (const c of list) {
      const ring = c.map((p) => [(p[0] + i * P) * s, (p[1] - (j + 1) * P) * s]), b = G.boxOf(ring);
      if (b[2] > 0 && b[0] < q.w && b[3] > -q.h && b[1] < 0) line(q, ring.concat([ring[0]]));
    }
  }

  // ---------- the patterns ---------------------------------------------------------------------------
  function batt(q, s) {                              // one loop after another across the whole thickness
    const long = q.w >= q.h, L = long ? q.w : q.h, T = long ? q.h : q.w, n = Math.max(1, Math.round(L / s)), p = L / n, r = Math.min(p * 0.36, T * 0.3), pts = [];
    const put = (x, y) => pts.push(long ? [x, -y] : [y, -x]);
    for (let i = 0; i <= n * 2; i++) {
      const x = i * p / 2, up = i % 2;                 // round ends top and bottom, joined by lines that lean
      for (let k = 0; k <= 10; k++) { const a = Math.PI * (1.12 - 1.24 * k / 10); put(x + r * Math.cos(a), up ? T - r + r * Math.sin(a) : r - r * Math.sin(a)); }
    }
    line(q, pts);
  }
  function endGrain(q, s) {                          // growth rings round a heart below the middle
    const c = [q.w * 0.38, q.h * 0.55], far = Math.hypot(Math.max(c[0], q.w - c[0]), q.h + c[1]);
    for (let i = 1; i * s < far && i < MOST; i++) {
      const r = (i + 0.3 * (hash(i, 3, 7) - 0.5)) * s, n = Math.max(10, Math.ceil(12 * Math.sqrt(r / s)));
      line(q, Array.from({ length: n + 1 }, (_, k) => G.at(c, r * (1 + 0.012 * Math.sin(k * 1.7 + i)), Math.PI + Math.PI * k / n)));
    }
  }
  function grain(q, s) {                             // long grain: easy lines, not evenly spaced
    const n = Math.max(2, Math.min(60, Math.ceil(q.w / s / 2)));
    for (let i = 1; i * s < q.h + s; i++) {
      const y = -(i - 0.5 + 0.35 * (hash(i, 1, 5) - 0.5)) * s, bow = s * 0.22 * (hash(i, 2, 5) - 0.5);
      line(q, Array.from({ length: n + 1 }, (_, k) => [q.w * k / n, y + bow * Math.sin(k * 0.9 + i)]));
    }
  }
  function plywood(q, s) {                           // plies along the length; every other one is end grain
    const long = q.w >= q.h, T = long ? q.h : q.w, L = long ? q.w : q.h, n = Math.max(3, Math.round(T / s) | 1), t = T / n, p = (x, y) => (long ? [x, -y] : [y, -x]);
    for (let i = 1; i < n; i++) line(q, [p(0, i * t), p(L, i * t)]);
    for (let i = 1; i < n; i += 2) for (let x = t; x < L + t; x += t * 2.2) line(q, [p(x - t * 0.7, i * t), p(x, (i + 1) * t)]);
  }
  function brickCut(q, s) {                          // each brick hatched, with its bed joints left clear
    const j = s * 0.14;
    for (let r = 0; r * s < q.h; r++) {
      const y1 = -r * s - j, y0 = -(r + 1) * s;
      line(q, [[0, y0], [q.w, y0]]); line(q, [[0, y1], [q.w, y1]]);
      shade(q, 0, y0, q.w, y1, s * 0.33, 0.8);
    }
  }
  // Block cut up the wall: two face shells, the hollow cell between them, a bed joint at each course.
  function blockCut(q, s) {
    const j = s * 0.047, shell = Math.min(s * 0.164, q.w * 0.3), sides = [[0, shell], [q.w - shell, q.w]];
    for (let r = 0; r * s < q.h; r++) {
      const y1 = -r * s - j, y0 = -(r + 1) * s;
      for (const [a, b] of sides) {
        line(q, [[a, y0], [b, y0]]); line(q, [[a, y1], [b, y1]]);
        const x = a ? a : b, flare = a ? -1 : 1;         // the shell is a little thicker at the top, as a real one is
        line(q, [[x, y1], [x + flare * s * 0.03, y0]]);
        shade(q, a, y0, b, y1, s * 0.12, 0.8);
      }
      line(q, [[shell, y0], [q.w - shell, y0]], 0.6);
    }
  }
  // Block cut level, as on a plan: units two courses long, each with its two cells.
  function blockPlan(q, s) {
    const L = s * 2, j = s * 0.047, shell = Math.min(s * 0.164, q.h * 0.3), web = s * 0.14;
    for (let x = 0; x < q.w; x += L) {
      const a = x + j / 2, b = x + L - j / 2, m = (a + b) / 2;
      line(q, [[a, 0], [a, -q.h]]); line(q, [[b, 0], [b, -q.h]]);
      for (const [c, d] of [[a + web, m - web / 2], [m + web / 2, b - web]]) line(q, [[c, -shell], [d, -shell], [d, -q.h + shell], [c, -q.h + shell], [c, -shell]]);
      shade(q, a, -shell, b, 0, s * 0.12, 0.8); shade(q, a, -q.h, b, -q.h + shell, s * 0.12, 0.8);
      for (const [c, d] of [[a, a + web], [m - web / 2, m + web / 2], [b - web, b]]) shade(q, c, -q.h + shell, d, -shell, s * 0.12, 0.8);
    }
  }
  function concrete(q, s) {                          // sand, and stones as small triangles
    scatter(q, s * 0.55, 1, (c, r) => spot(q, c, s * (0.03 + 0.025 * r)));
    scatter(q, s * 1.9, 11, (c, r) => { const k = s * (0.2 + 0.13 * r), t = [0, 1, 2, 3].map((i) => G.at(c, k * (i % 3 === 1 ? 0.8 : 1), r * 6 + i * G.TAU / 3));
      if (t.every((p) => G.inside(p, q.poly))) line(q, t); });
  }
  function loose(q, s) {                             // small curls, no two the same way up
    scatter(q, s, 21, (c, r, i, j) => { const from = r * G.TAU, run = 2.6 + 1.6 * hash(i, j, 25), k = s * (0.2 + 0.12 * hash(i, j, 26));
      line(q, Array.from({ length: 9 }, (_, n) => G.at(c, k, from + run * n / 8))); });
    scatter(q, s, 31, (c) => spot(q, c, s * 0.045));
  }
  function earth(q, s) {                             // threes of short lines, turned about
    for (let i = -1; i * s * 1.5 < q.w + s; i++) for (let j = -1; j * s * 1.5 < q.h + s; j++) {
      const c = [(i + 0.5) * s * 1.5, -(j + 0.5) * s * 1.5], way = (i + j) % 2 ? 1 : -1, d = [Math.SQRT1_2, way * Math.SQRT1_2], n = [-d[1], d[0]];
      for (const k of [-1, 0, 1]) { const m = G.add(c, G.mul(n, k * s * 0.36)); line(q, [G.add(m, G.mul(d, -s * 0.52)), G.add(m, G.mul(d, s * 0.52))]); }
    }
  }
  function blocking(q) {                             // corner to corner: the area's own corners when it has four
    const c = q.poly.length === 4 ? q.poly : [[0, 0], [q.w, 0], [q.w, -q.h], [0, -q.h]];
    line(q, [c[0], c[2]]); line(q, [c[1], c[3]]);
  }

  // paper: spacing on paper at 3/32" text, for a pattern that is only a texture; real: its true size in inches.
  // fine: its smallest gap, in spacings: closer than 1.6 pixels it is shown as a tone.
  const LIST = [
    { id: 'gypsum', name: 'Diagonal', group: 'Lines', paper: 0.2, draw: (q, s) => rows(q, -45, s) },
    { id: 'cross', name: 'Crosshatch', group: 'Lines', paper: 0.2, draw: (q, s) => { rows(q, -45, s); rows(q, 45, s); } },
    { id: 'wood1', name: 'Wood, long grain', group: 'Wood', paper: 0.16, draw: grain },
    { id: 'endgrain', name: 'Wood, end grain', group: 'Wood', paper: 0.12, draw: endGrain },
    { id: 'blocking', name: 'Wood blocking, X', group: 'Wood', paper: 1, still: true, draw: blocking },
    { id: 'plywood', name: 'Plywood', group: 'Wood', real: 0.15, draw: plywood },
    { id: 'batt', name: 'Batt insulation', group: 'Insulation', paper: 0.3, fine: 0.4, draw: batt },
    { id: 'rigid', name: 'Rigid insulation', group: 'Insulation', paper: 0.16, draw: (q, s) => { rows(q, -30, s); rows(q, 30, s); } },
    { id: 'loose', name: 'Loose fill', group: 'Insulation', paper: 0.16, fine: 0.5, draw: loose },
    { id: 'brick', name: 'Brick, cut', group: 'Masonry', real: 8 / 3, fine: 0.33, draw: brickCut },
    { id: 'brickface', name: 'Brick, face', group: 'Masonry', real: 8 / 3, draw: (q, s) => bond(q, s * 3, s) },
    { id: 'cmusec', name: 'CMU, cut up the wall', group: 'Masonry', real: 8, fine: 0.12, draw: blockCut },
    { id: 'cmuplan', name: 'CMU, plan with cells', group: 'Masonry', real: 8, fine: 0.12, draw: blockPlan },
    { id: 'cmu', name: 'CMU, face', group: 'Masonry', real: 8, draw: (q, s) => bond(q, s * 2, s) },
    { id: 'grout', name: 'Grout or mortar', group: 'Masonry', paper: 0.05, fine: 0.8, draw: (q, s) => scatter(q, s, 41, (c, r) => spot(q, c, s * (0.09 + 0.09 * r))) },
    { id: 'stone', name: 'Stone', group: 'Masonry', paper: 0.4, draw: (q, s) => stones(q, s, 'stone', 7, 0.36, 0.72, 0.1, 5) },
    { id: 'concrete', name: 'Concrete', group: 'Ground', paper: 0.14, fine: 0.5, draw: concrete },
    { id: 'gravel', name: 'Gravel', group: 'Ground', paper: 0.18, fine: 0.7, draw: (q, s) => stones(q, s, 'gravel', 9, 0.32, 0.6, 0.2, 9) },
    { id: 'earth', name: 'Earth', group: 'Ground', paper: 0.22, fine: 0.36, draw: earth },
    { id: 'steel', name: 'Steel, solid', group: 'Metal', tone: 1 },
    { id: 'steelcut', name: 'Steel, large scale', group: 'Metal', paper: 0.24, fine: 0.25, draw: (q, s) => { rows(q, -45, s); rows(q, -45, s, s * 0.25); } },
    { id: 'tone', name: 'Light grey', group: 'Tone', tone: 0.16 },
    { id: 'mid', name: 'Mid grey', group: 'Tone', tone: 0.34 },
    { id: 'solid', name: 'Solid', group: 'Tone', tone: 1 },
  ];
  const find = new Map(LIST.map((p) => [p.id, p])), of = (id) => find.get(id) || LIST[0];      // one from a later version still reads as filled
  const PAPER_TEXT = 3 / 32;
  // The spacing for a new hatch: its true size, or a texture that suits words h high; for a batt, what suits its thickness.
  function spacingFor(id, h, pts) {
    const p = of(id), b = pts && G.boxOf(pts), thick = b ? Math.min(b[2] - b[0], b[3] - b[1]) : 0;
    if (p.tone !== undefined) return 0;
    let s = p.real || p.paper * (h || 1) / PAPER_TEXT;
    if (id === 'batt' && thick) s = G.r4(thick * 0.55);
    if (id === 'endgrain' && thick) s = Math.min(s, thick / 5);
    return Math.round(s * 1000) / 1000;
  }
  // What 1.7.0 drew: its patterns were spaced on paper, at the size of the hatch's own words (h).
  const OLD = { gypsum: 0.2, wood1: 0.16, plywood: 0.22, batt: 0.36, rigid: 0.12, brick: 0.22, cmu: 0.22, concrete: 0.14, gravel: 0.24, earth: 0.25 };
  const spacing17 = (id, h) => Math.round((OLD[id] || 0.2) * (h || 1) / PAPER_TEXT * 1000) / 1000;
  const spacingOf = (it) => (it.spacing > 0 ? it.spacing : it.h > 0 ? spacing17(it.pattern, it.h) : spacingFor(it.pattern, 1, it.pts) || 1);

  const flat = (it, tone) => ({ k: 'path', pts: it.pts, closed: true, fill: true, stroke: false, tone });
  // The pattern alone, cut to the area. A tone when there would be more of it than can be read.
  function fill(it) {
    const p = of(it.pattern), s = spacingOf(it), b = G.boxOf(it.pts || []);
    if (!b || it.pts.length < 3) return [];
    if (p.tone !== undefined) return [flat(it, p.tone)];
    const turn = (it.angle || 0) * Math.PI / 180, own = it.pts.map((q) => G.spin(q, -turn)), o = G.boxOf(own), at = [o[0], o[3]];
    const w = o[2] - o[0], h = o[3] - o[1], q = { w, h, poly: own.map((c) => G.sub(c, at)), out: [] };
    if (!(w > 0) || !(h > 0)) return [];
    if (!p.still && (Math.max(w, h) / s > MOST || (w / s) * (h / s) > 40000)) return [flat(it, 0.2)];
    p.draw(q, s);
    const back = (c) => G.spin(G.add(c, at), turn).map(G.r4);
    return q.out.map((e) => (e.k === 'dot' ? Object.assign(e, { c: back(e.c) }) : Object.assign(e, { pts: e.pts.map(back) })));
  }
  const kept = new WeakMap();                        // slow to work out, and items never change
  const edge = (it) => (it.bare ? [] : [{ k: 'path', pts: it.pts, closed: true, width: 2 }]);
  function prims(it, px) {
    const p = of(it.pattern);
    if (px && p.tone === undefined && !p.still && spacingOf(it) * (p.fine || 1) / px < 1.6) return [flat(it, 0.2)].concat(edge(it));
    let had = kept.get(it);
    if (!had) { had = fill(it).concat(edge(it)); kept.set(it, had); }
    return had;
  }

  V.hatches = { LIST, of, prims, fill, spacingFor, spacing17, spacingOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
