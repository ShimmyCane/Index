/* Drawing on Vellum: the CAD tools' rules. A text note, a dimension and a hatch are kept among a sheet's strokes
   (stroke.tool 'note', 'dim' or 'hatch'), so sync, Undo, copy and rescale treat them like any line. What can be
   picked, how it moves, turns, resizes, groups and copies, and finding the closed area round a point. Pure
   (tests/test_cad.js); js/cadui.js is the hand on it. Quick Detail's painters (js/detail.js) draw the three. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLOURS = [['black', 'Black', '#14171a'], ['red', 'Red', '#d1342b'], ['blue', 'Blue', '#2456c7'], ['green', 'Green', '#1f8a4c'], ['orange', 'Orange', '#e8741c'], ['purple', 'Purple', '#6a3bb5'], ['magenta', 'Pink', '#c81e8c'], ['grey', 'Grey', '#808080']];
  const WEIGHTS = { w1: 0.5, w2: 1, w3: 1.8, w4: 3 };      // times the usual width of a line
  const PATTERNS = [['gypsum', 'Diagonal'], ['wood1', 'Wood'], ['plywood', 'Plywood'], ['batt', 'Insulation'], ['rigid', 'Rigid'], ['brick', 'Brick'], ['cmu', 'CMU'], ['concrete', 'Concrete'], ['gravel', 'Gravel'], ['earth', 'Earth'], ['steel', 'Steel']];
  const PAPER_TEXT = 3 / 32;                        // Quick Detail's text height on paper: it sets the size of everything round it
  const colourOf = (id) => { const c = COLOURS.find((q) => q[0] === id); return c ? c[2] : null; };
  const isItem = (s) => s.tool === 'note' || s.tool === 'dim' || s.tool === 'hatch';
  const isLine = (s) => !isItem(s) && s.tool !== 'scale';      // a line: the eraser shield, the tests and the AI read it as one
  const textHeight = (win) => Math.round(win.w / 55 * 1000) / 1000;
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const xy = (p) => [p[0], p[1]];
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

  // A note, dimension or hatch as Quick Detail's painter takes it: { item, factor }.
  function detailItem(s) {
    const h = s.h || 1, factor = h / PAPER_TEXT, c = s.c, p = s.pts.map(xy);
    if (s.tool === 'note') {
      const [tip, at] = p, wide = s.box || h * 20;
      const beside = tip[0] < at[0] - h * 0.3 || tip[0] > at[0] + wide + h * 0.3 || tip[1] < at[1] - h * 0.3 || tip[1] > at[1] + h * 1.8;      // the tip is away from the words
      return { factor, item: { kind: 'note', text: s.text || '', at, width: wide, leaders: beside ? [{ tip }] : [], c } };
    }
    if (s.tool === 'hatch') return { factor, item: { kind: 'hatch', pts: p, pattern: s.pattern || 'gypsum', outline: !s.bare, c } };
    if (s.mode === 'angular') { const [vertex, p1, p2, at] = p; return { factor, item: { kind: 'dim', mode: 'angular', vertex, p1, p2, at, end: 'tick', c } }; }
    const [p1, p2, at] = p, run = s.mode === 'ortho' ? Math.abs(s.orient === 'v' ? p2[1] - p1[1] : p2[0] - p1[0]) : dist(p1, p2);
    return { factor, item: { kind: 'dim', mode: s.mode === 'ortho' ? 'ortho' : 'aligned', orient: s.orient, p1, p2, at, text: V.formatLength ? V.formatLength(run) : '', c } };
  }
  // Which way a straight dimension runs, from where its line was put.
  function orientOf(p1, p2, at) {
    const out = (i) => Math.max(0, Math.min(p1[i], p2[i]) - at[i], at[i] - Math.max(p1[i], p2[i]));
    if (!out(0) && !out(1)) return Math.abs(p2[0] - p1[0]) >= Math.abs(p2[1] - p1[1]) ? 'h' : 'v';
    return out(1) >= out(0) ? 'h' : 'v';
  }

  // ---------- where a thing is: { paths: [[points]], texts: [corners], areas: [polygons] } -------------
  function shape(s) {
    if (!isItem(s) || !V.detail) return { paths: [s.pts.map(xy)], texts: [], areas: [] };
    const { item, factor } = detailItem(s), out = { paths: [], texts: [], areas: [] };
    for (const q of V.detail.prims(item, factor)) {
      if (q.k === 'path') out.paths.push(q.closed ? q.pts.concat([q.pts[0]]) : q.pts);
      else if (q.k === 'dot') out.paths.push([q.c]);
      else if (q.k === 'text') out.texts.push(V.detail.textCorners(q));
    }
    if (s.tool === 'hatch') out.areas.push(s.pts.map(xy));
    return out;
  }
  function box(s) {
    const g = shape(s), all = g.paths.concat(g.texts, g.areas).flat();
    if (!all.length) return null;
    const us = all.map((p) => p[0]), vs = all.map((p) => p[1]);
    return [us.reduce((a, b) => Math.min(a, b)), vs.reduce((a, b) => Math.min(a, b)), us.reduce((a, b) => Math.max(a, b)), vs.reduce((a, b) => Math.max(a, b))];
  }
  function bounds(list) {
    const b = list.map(box).filter(Boolean);
    return b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : null;
  }
  function inside(p, poly) {
    let on = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) on = !on;
    }
    return on;
  }
  // How near a touch at p is to a thing, in inches: 0 on its words or inside its hatching.
  function near(s, p) {
    const g = shape(s);
    if (g.texts.concat(g.areas).some((q) => q.length > 2 && inside(p, q))) return 0;
    return g.paths.concat(g.areas.map((a) => a.concat([a[0]]))).reduce((m, pts) => (pts.length ? Math.min(m, V.tools.distance(p, pts)) : m), Infinity);
  }
  const hit = (s, p, r) => near(s, p) <= r;
  // The thing under a touch: the nearest within r, a later one winning a tie. A hatch gives way to a line on it.
  function pickAt(list, p, r) {
    let best = null, least = Infinity;
    for (const s of list) {
      let d = near(s, p);
      if (d > r) continue;
      if (s.tool === 'hatch') d = Math.max(d, r * 0.5);
      if (d <= least) { best = s; least = d; }
    }
    return best;
  }
  // A box dragged left to right takes what is wholly inside it; right to left, whatever it touches.
  function inBox(list, a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), crossing = b[0] < a[0];
    const has = (p) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
    const edges = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]];
    const turn = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const cross = (p, q) => edges.some(([c, d]) => turn(p, q, c) !== turn(p, q, d) && turn(c, d, p) !== turn(c, d, q));
    return list.filter((s) => {
      const g = shape(s), paths = g.paths.concat(g.texts.map((t) => t.concat([t[0]])), g.areas.map((t) => t.concat([t[0]])));
      if (!crossing) return paths.flat().length > 0 && paths.flat().every(has);
      return paths.some((pts) => pts.some(has) || pts.some((p, i) => i && cross(pts[i - 1], p))) || g.areas.concat(g.texts).some((q) => inside([x0, y0], q));
    }).map((s) => s.id);
  }
  // Everything grouped with any of these.
  function withGroups(list, ids) {
    const groups = new Set(list.filter((s) => ids.includes(s.id) && s.g).map((s) => s.g));
    return list.filter((s) => ids.includes(s.id) || (s.g && groups.has(s.g))).map((s) => s.id);
  }

  // ---------- changing: always a new stroke, never the old one touched ---------------------------------
  const mapped = (s, at) => Object.assign({}, s, { pts: s.pts.map((p) => at(p).map(r3).concat(p.slice(2))) });
  const move = (s, du, dv) => mapped(s, (p) => [p[0] + du, p[1] + dv]);
  function turn(s, about, angle) {
    const c = Math.cos(angle), n = Math.sin(angle);
    const out = mapped(s, (p) => [about[0] + (p[0] - about[0]) * c - (p[1] - about[1]) * n, about[1] + (p[0] - about[0]) * n + (p[1] - about[1]) * c]);
    if (s.tool === 'note') {                       // words stay level: their box goes round by its middle
      const h = s.h || 1, mid = [s.pts[1][0] + (s.box || h * 20) / 2, s.pts[1][1] + h * 0.75];
      const to = [about[0] + (mid[0] - about[0]) * c - (mid[1] - about[1]) * n, about[1] + (mid[0] - about[0]) * n + (mid[1] - about[1]) * c];
      out.pts = [out.pts[0], [r3(to[0] - (mid[0] - s.pts[1][0])), r3(to[1] - (mid[1] - s.pts[1][1]))].concat(s.pts[1].slice(2))];
    }
    if (s.tool === 'dim' && s.mode === 'ortho') {   // a quarter turn swaps across and up; any other leaves it along its points
      const quarters = angle / (Math.PI / 2);
      if (Math.abs(quarters - Math.round(quarters)) < 1e-6) { if (Math.round(quarters) % 2) out.orient = s.orient === 'v' ? 'h' : 'v'; } else { out.mode = 'aligned'; delete out.orient; }
    }
    return out;
  }
  function size(s, about, k) {
    const out = mapped(s, (p) => [about[0] + (p[0] - about[0]) * k, about[1] + (p[1] - about[1]) * k]);
    if (s.h) out.h = r3(s.h * k);
    if (s.box) out.box = r3(s.box * k);
    return out;
  }
  // The angle dragged, held to the nearest 15 degrees when it is within 4 of it.
  function snapAngle(a) {
    const step = Math.PI / 12, to = Math.round(a / step) * step;
    return Math.abs(a - to) <= Math.PI / 45 ? to : a;
  }
  const apply = (list, ids, f) => list.map((s) => (ids.includes(s.id) ? f(s) : s));
  const restyle = (list, ids, what) => apply(list, ids, (s) => {
    const out = Object.assign({}, s, what);
    for (const k of Object.keys(what)) if (what[k] === null) delete out[k];
    return out;
  });
  const group = (list, ids, g) => apply(list, ids, (s) => Object.assign({}, s, { g }));
  const ungroup = (list, ids) => restyle(list, ids, { g: null });

  // Copies are taken whole, without what ties them to the drawing they came from.
  const copy = (list, ids) => list.filter((s) => ids.includes(s.id)).map((s) => {
    const c = JSON.parse(JSON.stringify(s));
    delete c.built; delete c.take; delete c.t;
    return c;
  });
  function paste(clip, du, dv, newId) {
    const groups = new Map();
    return clip.map((s) => {
      const c = move(JSON.parse(JSON.stringify(s)), du, dv);
      c.id = newId();
      if (c.g) { if (!groups.has(c.g)) groups.set(c.g, newId()); c.g = groups.get(c.g); }
      return c;
    });
  }

  // ---------- one step of Undo: what was added, removed or changed between two lists of strokes ----------
  function diff(before, after) {
    const was = new Map(before.map((s, i) => [s.id, [s, i]])), is = new Set(after.map((s) => s.id)), changes = [];
    after.forEach((s, i) => { const w = was.get(s.id); if (!w) changes.push({ id: s.id, before: null, after: s, at: i }); else if (w[0] !== s) changes.push({ id: s.id, before: w[0], after: s, at: w[1] }); });
    before.forEach((s, i) => { if (!is.has(s.id)) changes.push({ id: s.id, before: s, after: null, at: i }); });
    return changes;
  }
  // back: true undoes the step, false does it again. A line someone else has since changed or removed is left as it is.
  function step(strokes, changes, back) {
    let list = strokes.slice();
    const to = (c) => (back ? c.before : c.after), from = (c) => (back ? c.after : c.before);
    for (const c of changes) {
      const i = list.findIndex((s) => s.id === c.id);
      if (!to(c)) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) { if (from(c)) list[i] = to(c); }
    }
    changes.filter((c) => to(c) && !from(c) && !list.some((s) => s.id === c.id)).sort((a, b) => a.at - b.at).forEach((c) => list.splice(Math.min(c.at, list.length), 0, to(c)));
    return list;
  }

  // The end of a line or a corner within r of p, so a dimension or an arrow starts where the drawing does.
  function snap(list, p, r) {
    let best = null, least = r;
    for (const s of list) {
      if (!isLine(s) && s.tool !== 'hatch') continue;
      const ends = s.tool === 'hatch' ? s.pts : [s.pts[0], s.pts[s.pts.length - 1]];
      for (const q of ends) { const d = dist(p, q); if (d <= least) { best = xy(q); least = d; } }
    }
    return best || p;
  }

  // The closed area round p, bounded by these lines, as a polygon; null where it is open. The lines are laid on a
  // grid about 240 across, each a cell and a half thick, so a gap smaller than that counts as closed.
  function region(lines, p, win) {
    const cell = win.w / 240, W = 242, H = Math.ceil(win.h / cell) + 2, wall = new Uint8Array(W * H);
    const cx = (u) => Math.floor((u - win.u0) / cell) + 1, cy = (v) => Math.floor((v - win.v0) / cell) + 1;
    const put = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) wall[y * W + x] = 1; };
    for (const pts of lines) for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[i + 1] || a, n = Math.max(1, Math.ceil(dist(a, b) / (cell / 2)));
      for (let k = 0; k <= n; k++) { const x = cx(a[0] + (b[0] - a[0]) * k / n), y = cy(a[1] + (b[1] - a[1]) * k / n); put(x, y); put(x + 1, y); put(x, y + 1); put(x - 1, y); put(x, y - 1); }
    }
    const sx = cx(p[0]), sy = cy(p[1]);
    if (sx < 1 || sy < 1 || sx >= W - 1 || sy >= H - 1 || wall[sy * W + sx]) return null;
    const fill = new Uint8Array(W * H), queue = [sy * W + sx];
    fill[sy * W + sx] = 1;
    while (queue.length) {
      const at = queue.pop(), x = at % W, y = (at - x) / W;
      if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) return null;          // out to the edge of the paper: not closed
      for (const to of [at + 1, at - 1, at + W, at - W]) if (!fill[to] && !wall[to]) { fill[to] = 1; queue.push(to); }
    }
    const grown = new Uint8Array(W * H);             // back out to the middle of the lines
    for (let at = 0; at < W * H; at++) if (fill[at]) for (const d of [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) grown[at + d] = 1;
    // walk round the outside edge of the filled cells, corner to corner
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grown[y * W + x] === 1;
    let start = grown.indexOf(1);
    let x = start % W, y = (start - x) / W, dir = 0;
    const from = [x, y], ring = [], DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let guard = 0; guard < 8 * W * H; guard++) {
      ring.push([win.u0 + (x - 1) * cell, win.v0 + (y - 1) * cell]);
      // at corner x,y looking along dir, the cells ahead: left of the way and right of the way
      const ahead = [[[x, y - 1], [x, y]], [[x, y], [x - 1, y]], [[x - 1, y], [x - 1, y - 1]], [[x - 1, y - 1], [x, y - 1]]];
      let next = dir;
      for (const turnBy of [3, 0, 1, 2]) {           // left first, then straight, then right
        const d = (dir + turnBy) % 4, [l, r] = ahead[d];
        if (on(r[0], r[1]) && !on(l[0], l[1])) { next = d; break; }
      }
      dir = next;
      x += DIRS[dir][0]; y += DIRS[dir][1];
      if (x === from[0] && y === from[1]) break;
    }
    const half = Math.floor(ring.length / 2);
    const poly = V.tools.thin(ring.slice(0, half + 1), cell * 1.3).slice(0, -1).concat(V.tools.thin(ring.slice(half).concat([ring[0]]), cell * 1.3).slice(0, -1));
    return poly.length > 2 ? poly.map((q) => q.map(r3)) : null;
  }

  V.cad = { COLOURS, WEIGHTS, PATTERNS, colourOf, isItem, isLine, textHeight, detailItem, orientOf, shape, box, bounds, inside, near, hit, pickAt, inBox, withGroups, move, turn, size, snapAngle, apply, restyle, group, ungroup, copy, paste, diff, step, snap, region };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
