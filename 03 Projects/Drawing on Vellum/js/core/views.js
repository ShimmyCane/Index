/* Drawing on Vellum: the model seen flat. A view is { u, v, toward }: which way is right, down and at you, in model
   inches (x right on the plan, y up the plan, z up). A section can look any way across the plan. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./units.js'); require('./sheets.js'); }

  const VIEWS = {
    front: { u: [1, 0, 0], v: [0, 0, -1], toward: [0, -1, 0], ground: true, said: 'across: width · up: height' },
    side: { u: [0, 1, 0], v: [0, 0, -1], toward: [1, 0, 0], ground: true, said: 'across: depth · up: height' },
    top: { u: [1, 0, 0], v: [0, -1, 0], toward: [0, 0, 1], said: 'across: width · up: depth' },
  };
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

  // ---------- which way a sheet looks -----------------------------------------------------------------
  // sheet.cut, all optional: at   a plan or 3-D view: the height of the cut. An elevation: where the plane is.
  //   depth  how far past the plane is still seen
  //   flip   an elevation seen from the other side
  //   line   { a: [x, y], b: [x, y] } a section drawn on a plan. Standing at a and facing b, it looks to the left;
  //          flip looks to the right. Its own u = 0 is the middle of the line.
  const neg = (a) => a.map((n) => (n ? -n : 0));
  function viewOf(sheet) {
    const name = V.sheets.kindOf(sheet).view, cut = sheet.cut || {};
    if (!name) return null;
    if (cut.line && name !== 'top') {
      const { a, b } = cut.line, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = cut.flip ? -1 : 1;
      const along = [(b[0] - a[0]) / len * k, (b[1] - a[1]) / len * k, 0], toward = [along[1], -along[0], 0];
      return { u: along, v: [0, 0, -1], toward, ground: true, said: 'section', from: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0] };
    }
    const f = VIEWS[name];
    return cut.flip && f.ground ? Object.assign({}, f, { u: neg(f.u), toward: neg(f.toward) }) : f;
  }
  // The cut as levels along `toward`: { near, far } (near undefined: nothing is taken off the front).
  function cutOf(sheet, f) {
    const cut = sheet.cut;
    if (!f || !cut) return null;
    const near = cut.line && f.from ? dot(f.from, f.toward) : Number.isFinite(cut.at) ? cut.at * (f.toward.find((n) => n) > 0 ? 1 : -1) : undefined;
    return near === undefined && !(cut.depth > 0) ? null : { near, depth: cut.depth > 0 ? cut.depth : undefined };
  }
  function looking(sheet) {
    const f = viewOf(sheet);
    if (!f || !f.ground) return '';
    const deg = (Math.atan2(-f.toward[0], -f.toward[1]) * 180 / Math.PI + 360) % 360;
    return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
  }
  function cutSaid(sheet) {
    const c = sheet.cut, L = V.units.format, out = [], f = viewOf(sheet);
    if (!f || !c) return '';
    if (f.ground) out.push(`looking ${looking(sheet)}`);
    if (Number.isFinite(c.at) && !c.line) out.push(f.ground ? `cut at ${L(c.at)}` : `cut ${L(c.at)} above ground`);
    if (c.depth > 0) out.push(`${L(c.depth)} deep`);
    return out.join(' · ');
  }
  const rel = (f, p) => (f.from ? p.map((n, i) => n - f.from[i]) : p);
  // A model point on the sheet, in its inches; and back, on the cut plane or through the origin.
  const toSheet = (f, p) => { const q = rel(f, p); return [dot(q, f.u), dot(q, f.v)]; };
  const toModel = (f, u, v) => [0, 1, 2].map((i) => u * f.u[i] + v * f.v[i] + (f.from ? f.from[i] : 0));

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

  // Every part is convex but a ring, which is taken as short convex pieces.
  function pieces(part) {
    if (part.shape !== 'ring') return [points(part).outer];
    const n = 32, a = AXIS[part.axis];
    const rings = [-part.t / 2, part.t / 2].flatMap((k) => [part.d / 2, part.d / 2 - part.t].map((r) => circle(move(part.center, a, k), a, r, n)));
    return Array.from({ length: n }, (_, i) => rings.flatMap((c) => [c[i], c[(i + 1) % n]]));
  }
  // Where the lines between points on either side of a level cross it. For a convex shape their hull is its cut face.
  function crossings(pts, levels, at) {
    const under = [], over = [];
    pts.forEach((p, i) => { if (levels[i] < at - 1e-6) under.push(i); else if (levels[i] > at + 1e-6) over.push(i); });
    const out = [];
    for (const i of under) {
      for (const j of over) {
        const k = (at - levels[i]) / (levels[j] - levels[i]);
        out.push(pts[i].map((n, q) => n + (pts[j][q] - n) * k));
      }
    }
    return out;
  }

  // Every part's outline on this sheet: { id, color, pts, hole, near, face }. face: where the cut goes through it.
  function shapes(model, sheet) {
    const f = viewOf(sheet), cut = cutOf(sheet, f);
    if (!f) return [];
    if (!cut) return model.parts.map((p) => outline(f, p));
    const level = (p) => dot(p, f.toward);
    // With no cut plane the depth starts at the nearest thing standing above the ground, so a wide slab does not count.
    let near = Infinity, from = cut.near;
    if (cut.near !== undefined) near = cut.near;
    else {
      const all = model.parts.map((p) => points(p).outer), standing = all.filter((pts) => pts.some((q) => q[2] > 0.5));
      from = (standing.length ? standing : all).flat().map(level).reduce((a, b) => Math.max(a, b), -Infinity);
    }
    const far = cut.depth ? from - cut.depth : -Infinity;
    return model.parts.flatMap((part) => cutPart(f, part, level, near, far));
  }
  function cutPart(f, part, level, near, far) {
    const all = points(part).outer.map(level), lo = Math.min(...all), hi = Math.max(...all);
    if (lo >= near - 1e-6 || hi <= far + 1e-6) return [];
    if (hi <= near + 1e-6 && lo >= far - 1e-6) return [outline(f, part)];
    return pieces(part).flatMap((pts) => {
      const levels = pts.map(level);
      if (Math.min(...levels) >= near - 1e-6 || Math.max(...levels) <= far + 1e-6) return [];
      const face = crossings(pts, levels, near);
      const kept = pts.filter((p, i) => levels[i] <= near + 1e-6 && levels[i] >= far - 1e-6).concat(face, far > -Infinity ? crossings(pts, levels, far) : []);
      const out = hull(kept.map((q) => toSheet(f, q)));
      if (out.length < 3 || area(out) < 1e-4) return [];
      const shape = { id: part.id, color: part.color, pts: out, near: Math.min(near, Math.max(...levels)) }, flat = hull(face.map((q) => toSheet(f, q)));
      if (flat.length > 2 && area(flat) > 1e-4) shape.face = flat;
      return [shape];
    });
  }
  // The box round what the sheet shows of the model, { u0, v0, w, h }, or null.
  function extent(model, sheet) {
    const all = shapes(model, sheet).flatMap((s) => s.pts);
    if (!all.length) return null;
    const lo = (i) => all.reduce((m, p) => Math.min(m, p[i]), Infinity), hi = (i) => all.reduce((m, p) => Math.max(m, p[i]), -Infinity);
    return { u0: lo(0), v0: lo(1), w: hi(0) - lo(0), h: hi(1) - lo(1) };
  }
  // The window that shows all of it, with room for the sizes.
  function windowFor(model, sheet) {
    const box = extent(model, sheet), asp = V.sheets.aspect(sheet), f = viewOf(sheet);
    if (!box) { const w = 40, h = w / asp; return { u0: -w / 2, v0: f && f.ground ? -h * 0.86 : -h / 2, w, h }; }
    const m = Math.max(box.w, box.h, 8) * 0.18;
    return V.sheets.shape({ u0: box.u0 - m, v0: box.v0 - m, w: box.w + 2 * m, h: box.h + 2 * m }, asp);
  }

  V.bounds = bounds;
  V.floating = floating;
  V.views = { VIEWS, rotate, points, hull, area, viewOf, cutOf, looking, cutSaid, toSheet, toModel, shapes, extent, windowFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
