/* Drawing on Vellum: the closed area round a point, for a hatch, and the loop drawn round a point, for a bubble.
   Lines drawn by hand do not quite meet, so the area is found on a fine grid and a small gap counts as closed.
   Corners that are really there are then given back exactly. Pure (tests/test_select.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./geometry.js');
  const G = V.geo, STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // The lines laid on a grid about n cells across: { W, H, cell, wall, x(u), y(v) }.
  function lay(runs, win, n) {
    const cell = win.w / n, W = n + 2, H = Math.ceil(win.h / cell) + 2, wall = new Uint8Array(W * H);
    const x = (u) => Math.floor((u - win.u0) / cell) + 1, y = (v) => Math.floor((v - win.v0) / cell) + 1;
    const put = (i, j) => { if (i >= 0 && j >= 0 && i < W && j < H) wall[j * W + i] = 1; };
    for (const pts of runs) for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[i + 1] || a, steps = Math.min(4000, Math.max(1, Math.ceil(G.dist(a, b) / (cell / 2))));
      for (let k = 0; k <= steps; k++) {
        const c = x(a[0] + (b[0] - a[0]) * k / steps), d = y(a[1] + (b[1] - a[1]) * k / steps);
        put(c, d); put(c + 1, d); put(c, d + 1); put(c - 1, d); put(c, d - 1);
      }
    }
    return { W, H, cell, wall, x, y };
  }
  // The cells reached from one without crossing a line, or null when that runs off the paper.
  function flood({ W, H, wall }, from) {
    const fill = new Uint8Array(W * H), queue = [from];
    fill[from] = 1;
    while (queue.length) {
      const at = queue.pop(), x = at % W, y = (at - x) / W;
      if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) return null;
      for (const to of [at + 1, at - 1, at + W, at - W]) if (!fill[to] && !wall[to]) { fill[to] = 1; queue.push(to); }
    }
    return fill;
  }
  // Round the outside of the filled cells, corner to corner.
  function edge({ W, H }, fill) {
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && fill[y * W + x] === 1, start = fill.indexOf(1), ring = [];
    let x = start % W, y = (start - x) / W, dir = 0;
    const from = [x, y];
    for (let guard = 0; guard < 8 * W * H; guard++) {
      ring.push([x, y]);
      const ahead = [[[x, y - 1], [x, y]], [[x, y], [x - 1, y]], [[x - 1, y], [x - 1, y - 1]], [[x - 1, y - 1], [x, y - 1]]];
      for (const by of [3, 0, 1, 2]) {                // left first, then straight on, then right
        const d = (dir + by) % 4, [l, r] = ahead[d];
        if (on(r[0], r[1]) && !on(l[0], l[1])) { dir = d; break; }
      }
      x += STEPS[dir][0]; y += STEPS[dir][1];
      if (x === from[0] && y === from[1]) break;
    }
    return ring;
  }
  // Where a corner really is: where two of the lines beside it cross or meet, else their end, else the nearest place on one.
  function truth(p, segs, near) {
    const here = segs.filter(([a, b]) => G.toSegment(p, a, b) < near).slice(0, 12);
    let best = null, least = near;
    const offer = (q) => { const d = q ? G.dist(p, q) : Infinity; if (d < least) { least = d; best = q; } };
    here.forEach(([a, b], i) => here.slice(i + 1).forEach(([c, d]) => {
      if (Math.abs(G.cross(G.unit(G.sub(b, a)), G.unit(G.sub(d, c)))) > 0.2) offer(G.crossing(a, b, c, d, true));
    }));
    if (!best) for (const [a, b] of here) offer(G.add(a, G.mul(G.sub(b, a), Math.max(0, Math.min(1, G.foot(p, a, b).t)))));
    return best || p;
  }
  function exact(poly, runs, cell) {
    const near = cell * 4, box = G.boxOf(poly), segs = [];
    for (const pts of runs) for (let i = 1; i < pts.length; i++) {
      const b = G.boxOf([pts[i - 1], pts[i]]);
      if (b[0] <= box[2] + near && b[2] >= box[0] - near && b[1] <= box[3] + near && b[3] >= box[1] - near) segs.push([pts[i - 1], pts[i]]);
    }
    const out = poly.map((p) => truth(p, segs, near));
    return out.filter((p, i) => G.dist(p, out[(i + 1) % out.length]) > cell * 0.02).map((p) => G.round(p.slice(0, 2)));
  }
  // The closed area round p as a polygon, or null where it is open. runs: every line as a list of points. Looked for over
  // the whole window, then on a finer grid where the lines are close together, as in a thin wall on a wide drawing.
  function around(runs, p, win) {
    for (const n of [240, 720, 1600]) {
      const g = lay(runs, win, n), sx = g.x(p[0]), sy = g.y(p[1]);
      if (sx < 1 || sy < 1 || sx >= g.W - 1 || sy >= g.H - 1) return null;
      if (g.wall[sy * g.W + sx]) continue;
      const fill = flood(g, sy * g.W + sx);
      if (!fill) return null;
      const grown = new Uint8Array(fill.length), { W } = g;      // back out to the middle of the lines
      for (let at = 0; at < fill.length; at++) if (fill[at]) for (const d of [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) grown[at + d] = 1;
      const ring = edge(g, grown).map(([x, y]) => [win.u0 + (x - 1) * g.cell, win.v0 + (y - 1) * g.cell]);
      const poly = G.thinRing(exact(G.thinRing(ring, g.cell * 1.3), runs, g.cell), g.cell * 0.05);
      return poly.length > 2 && Math.abs(G.area(poly)) > g.cell * g.cell ? poly : null;
    }
    return null;
  }
  // The smallest line round p that comes back to where it began. A section's own lines run through its bubbles, so the
  // bubble is looked for as one line, not as a closed area.
  function loop(runs, p) {
    let best = null, least = Infinity;
    for (const pts of runs) {
      if (pts.length < 4) continue;
      const b = G.boxOf(pts), w = b[2] - b[0], h = b[3] - b[1], size = Math.max(w, h), ends = Math.max(1, Math.floor(pts.length / 4));
      const meets = pts.slice(0, ends).some((a) => pts.slice(-ends).some((z) => G.dist(a, z) < size * 0.15));
      if (Math.min(w, h) < size * 0.3 || !meets) continue;
      const area = Math.abs(G.area(pts));
      if (G.inside(p, pts) && area > w * h * 0.4 && area < least) { least = area; best = pts; }
    }
    return best;
  }
  V.region = { around, loop };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
