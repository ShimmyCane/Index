/* Drawing on Vellum: the flat views, worked out from the parts. Front, side and top are the parts seen square on:
   each part's outline, far ones first so near ones cover them, with the overall sizes. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./model.js');

  // u is across the sheet, v is down it, toward points at the viewer. axes names what u and -v measure.
  const VIEWS = {
    front: { u: [1, 0, 0], v: [0, 0, -1], toward: [0, -1, 0], axes: ['x', 'z'], ground: true },
    side: { u: [0, 1, 0], v: [0, 0, -1], toward: [1, 0, 0], axes: ['y', 'z'], ground: true },
    top: { u: [1, 0, 0], v: [0, -1, 0], toward: [0, 0, 1], axes: ['x', 'y'] },
    sketch: { u: [1, 0, 0], v: [0, -1, 0], toward: [0, 0, 1], axes: ['x', 'y'] },
    sheet: { u: [1, 0, 0], v: [0, -1, 0], toward: [0, 0, 1], axes: ['x', 'y'] },   // not defined yet
  };
  const free = (kind) => kind === 'sheet' || kind === 'sketch';
  const AXES_SAID = { front: 'across: width · up: height', side: 'across: depth · up: height', top: 'across: width · up: depth' };
  const ASPECT = 640 / 460;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

  // Turned about x, y and z in degrees, in the order three.js uses (Euler XYZ), so both views agree.
  function rotate(p, turn) {
    const [a, b, c] = turn.map((d) => d * Math.PI / 180);
    let [x, y, z] = p;
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    return [x, y, z];
  }
  // n points round a circle of radius r at c, square to the direction dir.
  function circle(c, dir, r, n) {
    const len = Math.hypot(...dir), d = dir.map((k) => k / len);
    const helper = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let s = cross(d, helper);
    const sl = Math.hypot(...s);
    s = s.map((k) => k / sl);
    const t = cross(d, s);
    return Array.from({ length: n }, (_, i) => {
      const q = 2 * Math.PI * i / n;
      return c.map((k, j) => k + r * (Math.cos(q) * s[j] + Math.sin(q) * t[j]));
    });
  }
  const move = (p, dir, k) => p.map((n, i) => n + dir[i] * k);

  // The corner points of a part; a ring also has the points round its hole.
  function points(part) {
    const n = 32;
    if (part.shape === 'box') {
      const [w, d, h] = part.size.map((k) => k / 2);
      const out = [];
      for (const x of [-w, w]) for (const y of [-d, d]) for (const z of [-h, h]) out.push(rotate([x, y, z], part.turn || [0, 0, 0]).map((k, i) => k + part.center[i]));
      return { outer: out };
    }
    if (part.shape === 'rod') {
      const dir = part.to.map((k, i) => k - part.from[i]);
      return { outer: circle(part.from, dir, part.d / 2, n).concat(circle(part.to, dir, part.d / 2, n)) };
    }
    if (part.shape === 'disc' || part.shape === 'ring') {
      const a = AXIS[part.axis], ends = [move(part.center, a, -part.t / 2), move(part.center, a, part.t / 2)];
      const outer = ends.flatMap((c) => circle(c, a, part.d / 2, n));
      return part.shape === 'disc' ? { outer } : { outer, inner: circle(part.center, a, part.d / 2 - part.t, n) };
    }
    if (part.shape === 'cone') {
      return { outer: circle(part.center, AXIS.z, part.d / 2, part.sides || 24).concat([move(part.center, AXIS.z, part.h)]) };
    }
    const r = part.d / 2; // ball: its three great circles give every view a round outline
    return { outer: [AXIS.x, AXIS.y, AXIS.z].flatMap((a) => circle(part.center, a, r, n)) };
  }

  // { min: [x,y,z], max: [x,y,z] } of a list of parts, or null when there are none.
  function bounds(parts) {
    const all = parts.flatMap((p) => points(p).outer);
    if (!all.length) return null;
    return { min: [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i]))), max: [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i]))) };
  }

  // Parts that touch neither the ground nor another part: nothing is holding them up.
  function floating(model) {
    const boxes = model.parts.map((p) => ({ id: p.id, b: bounds([p]) }));
    const held = new Set(boxes.filter((x) => x.b.min[2] <= 0.25).map((x) => x.id));
    const touch = (a, b) => [0, 1, 2].every((i) => a.min[i] <= b.max[i] + 0.25 && b.min[i] <= a.max[i] + 0.25);
    let grew = true;
    while (grew) {
      grew = false;
      for (const x of boxes) if (!held.has(x.id) && boxes.some((y) => held.has(y.id) && touch(x.b, y.b))) { held.add(x.id); grew = true; }
    }
    return boxes.filter((x) => !held.has(x.id)).map((x) => x.id);
  }

  const toSheet = (f, p) => [dot(p, f.u), dot(p, f.v)];
  // A sheet point in the two model measures of that view, e.g. { x, z } on the front.
  const toModel = (f, su, sv) => ({ [f.axes[0]]: su, [f.axes[1]]: -sv });

  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 1e-9) out.pop();
        out.push(q);
      }
      out.pop();
      return out;
    };
    return half(p).concat(half(p.slice().reverse()));
  }
  const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

  function outline(f, part) {
    const p = points(part);
    const out = { id: part.id, color: part.color, pts: hull(p.outer.map((q) => toSheet(f, q))), near: Math.max(...p.outer.map((q) => dot(q, f.toward))) };
    if (p.inner) {
      const hole = hull(p.inner.map((q) => toSheet(f, q)));
      if (hole.length > 2 && area(hole) > 0.05 * area(out.pts)) out.hole = hole;
    }
    return out;
  }

  const gridStep = (w) => (w <= 24 ? 1 : w <= 60 ? 2 : w <= 150 ? 6 : 12);

  // The drawing of one sheet: a grid, the ground, the parts, the overall sizes. Coordinates are sheet inches.
  function derive(model, sheet) {
    const f = VIEWS[sheet.kind];
    if (!f) return [];
    const win = sheet.win, out = [{ k: 'grid', step: gridStep(win.w) }];
    if (sheet.kind === 'sheet') out.push({ k: 'guide', v: win.v0 + win.h * 0.86, text: 'ground line, for elevations' });
    if (free(sheet.kind)) return out;
    out.push({ k: 'label', text: AXES_SAID[sheet.kind] });
    if (sheet.kind === 'top') out.push({ k: 'cross', at: [0, 0] });
    const shapes = model.parts.map((p) => outline(f, p)).sort((a, b) => a.near - b.near);
    if (f.ground) out.push({ k: 'line', line: 3, pts: [[win.u0 + win.w * 0.04, 0], [win.u0 + win.w * 0.96, 0]] });
    for (const s of shapes) out.push({ k: 'poly', id: s.id, color: s.color, line: 1, pts: s.pts, holes: s.hole ? [s.hole] : [] });
    if (shapes.length) {
      const all = shapes.flatMap((s) => s.pts);
      const u0 = Math.min(...all.map((q) => q[0])), u1 = Math.max(...all.map((q) => q[0]));
      const v0 = Math.min(...all.map((q) => q[1])), v1 = Math.max(...all.map((q) => q[1]));
      const off = win.w * 0.05;
      out.push({ k: 'dim', p1: [u0, v1], p2: [u1, v1], off, text: V.formatLength(u1 - u0) });
      out.push({ k: 'dim', p1: [u0, v0], p2: [u0, v1], off, text: V.formatLength(v1 - v0) });
    }
    return out;
  }

  // The window that shows the whole model on a sheet, with room for the sizes.
  function defaultWindow(model, sheet) {
    const f = VIEWS[sheet.kind] || VIEWS.front;
    const all = free(sheet.kind) ? [] : model.parts.flatMap((p) => points(p).outer.map((q) => toSheet(f, q)));
    if (!all.length) {
      const w = 40, h = w / ASPECT;
      return { u0: -w / 2, v0: f.ground ? -h * 0.86 : -h / 2, w, h };
    }
    const u0 = Math.min(...all.map((q) => q[0])), u1 = Math.max(...all.map((q) => q[0]));
    const v0 = Math.min(...all.map((q) => q[1])), v1 = Math.max(...all.map((q) => q[1]));
    const w = Math.max((u1 - u0) * 1.36, (v1 - v0) * 1.36 * ASPECT, 12), h = w / ASPECT;
    return { u0: (u0 + u1 - w) / 2, v0: (v0 + v1 - h) / 2, w, h };
  }

  // A sheet's window only ever grows, so that what was drawn stays put while the model gets bigger.
  function growWindow(model, sheet) {
    if (free(sheet.kind) || !VIEWS[sheet.kind] || !model.parts.length) return sheet.win;
    const need = defaultWindow(model, sheet), now = sheet.win;
    const inner = { u0: need.u0 + need.w * 0.08, v0: need.v0 + need.h * 0.08, u1: need.u0 + need.w * 0.92, v1: need.v0 + need.h * 0.92 };
    if (inner.u0 >= now.u0 && inner.v0 >= now.v0 && inner.u1 <= now.u0 + now.w && inner.v1 <= now.v0 + now.h) return now;
    const u0 = Math.min(now.u0, need.u0), v0 = Math.min(now.v0, need.v0);
    const u1 = Math.max(now.u0 + now.w, need.u0 + need.w), v1 = Math.max(now.v0 + now.h, need.v0 + need.h);
    const w = Math.max(u1 - u0, (v1 - v0) * ASPECT), h = w / ASPECT;
    return { u0: (u0 + u1 - w) / 2, v0: (v0 + v1 - h) / 2, w, h };
  }

  // A sheet that has just been defined: put the origin where that view wants it (ground near the bottom of an
  // elevation, the middle of a plan) without moving anything on the screen. Strokes move with their window.
  function reframe(sheet, kind) {
    const f = VIEWS[kind], win = Object.assign({}, sheet.win);
    const dv = (f.ground ? -win.h * 0.86 : -win.h / 2) - win.v0, du = -win.w / 2 - win.u0;
    win.u0 += du; win.v0 += dv;
    for (const s of sheet.strokes) for (const p of s.pts) { p[0] = Math.round((p[0] + du) * 100) / 100; p[1] = Math.round((p[1] + dv) * 100) / 100; }
    sheet.win = win;
  }
  // "This paper is 8 ft wide": the drawing keeps its place on the paper and takes the new size.
  function rescale(sheet, width) {
    const k = width / sheet.win.w;
    sheet.win = { u0: sheet.win.u0 * k, v0: sheet.win.v0 * k, w: width, h: sheet.win.h * k };
    for (const s of sheet.strokes) for (const p of s.pts) { p[0] = Math.round(p[0] * k * 100) / 100; p[1] = Math.round(p[1] * k * 100) / 100; }
  }

  Object.assign(V, { reframe, rescale, VIEWS, rotate, points, bounds, floating, toSheet, toModel, hull, outline, derive, defaultWindow, growWindow });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
