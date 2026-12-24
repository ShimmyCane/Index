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
  const aspectOf = (sheet) => ((sheet.rect && sheet.rect.w) || 640) / ((sheet.rect && sheet.rect.h) || 460);     // the shape of its frame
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
  const toModel = (f, su, sv) => ({ [f.axes[0]]: su * f.u['xyz'.indexOf(f.axes[0])], [f.axes[1]]: -sv });      // u is -1 on a flipped elevation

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

  // Sections and plan cuts (rect.cut). pos: where the cut plane is, in model inches (a height on a plan, y on a front,
  // x on a side). depth: how far beyond it is still seen. flip: an elevation seen from the other side. Blank = all.
  const CUTS = ['front', 'side', 'top'];
  const neg = (a) => a.map((n) => (n ? -n : 0));
  const viewOf = (sheet) => {
    const f = VIEWS[sheet.kind];
    const flip = f && f.ground && sheet.rect && sheet.rect.cut && sheet.rect.cut.flip;
    return flip ? Object.assign({}, f, { u: neg(f.u), toward: neg(f.toward) }) : f;
  };
  function cutOf(sheet) {
    const c = CUTS.includes(sheet.kind) && sheet.rect && sheet.rect.cut;
    if (!c) return null;
    const pos = Number.isFinite(c.pos) ? c.pos : undefined, depth = c.depth > 0 ? c.depth : undefined;
    return pos === undefined && depth === undefined ? null : { pos, depth };
  }
  const LOOKS = { front: ['north', 'south'], side: ['west', 'east'] };      // as built, and flipped
  const lookingOf = (sheet) => (LOOKS[sheet.kind] ? LOOKS[sheet.kind][sheet.rect && sheet.rect.cut && sheet.rect.cut.flip ? 1 : 0] : null);
  function cutSaid(sheet) {
    const c = cutOf(sheet), L = V.formatLength, out = [], look = lookingOf(sheet);
    if (sheet.kind === 'top') {
      if (c && c.pos !== undefined) out.push(`cut ${L(c.pos)} above ground`);
    } else if (look) {
      if (sheet.rect && sheet.rect.cut) out.push(`looking ${look}`);
      if (c && c.pos !== undefined) out.push(`section at ${L(c.pos)}`);
    }
    if (c && c.depth) out.push(`${L(c.depth)} deep`);
    return out.join(' · ');
  }

  // "4'", "4'-6 1/2\"", "54\"", "-6". A bare number is feet. null when it is not a length.
  function parseLength(text) {
    const t = String(text).trim().replace(/[’′]/g, "'").replace(/[”″]/g, '"');
    const m = /^(-)?\s*(?:(\d+(?:\.\d+)?)\s*(?:'|ft\b))?\s*-?\s*(?:(\d+(?:\.\d+)?)?\s*(?:(\d+)\/(\d+))?\s*(?:"|in\b))?$/.exec(t);
    let n = null;
    if (/^-?\d+(\.\d+)?$/.test(t)) n = Number(t) * 12;
    else if (m && (m[2] || m[3] || m[4])) n = (m[1] ? -1 : 1) * ((Number(m[2]) || 0) * 12 + (Number(m[3]) || 0) + (m[4] && Number(m[5]) ? m[4] / m[5] : 0));
    return Number.isFinite(n) && Math.abs(n) <= 10000 ? n : null;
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

  // The outlines a sheet shows: all of each part, or what is left between the cut plane and the view depth.
  // face: where the cut plane goes through it.
  function shapesFor(model, sheet) {
    const f = viewOf(sheet), cut = cutOf(sheet);
    if (!f) return [];
    if (!cut) return model.parts.map((p) => outline(f, p));
    const level = (p) => dot(p, f.toward), sign = f.toward.find((n) => n);
    // With no cut plane nothing is taken off the front, and the depth starts at the nearest thing standing above the
    // ground, so a wide site slab does not count.
    let near = Infinity, from = 0;
    if (cut.pos !== undefined) near = from = cut.pos * sign;
    else {
      const all = model.parts.map((p) => points(p).outer), standing = all.filter((pts) => pts.some((q) => q[2] > 0.5));
      from = Math.max(...(standing.length ? standing : all).flat().map(level));
    }
    const far = cut.depth ? from - cut.depth : -Infinity;
    const out = [];
    for (const part of model.parts) {
      const all = points(part).outer.map(level), lo = Math.min(...all), hi = Math.max(...all);
      if (lo >= near - 1e-6 || hi <= far + 1e-6) continue;
      if (hi <= near + 1e-6 && lo >= far - 1e-6) { out.push(outline(f, part)); continue; }
      for (const pts of pieces(part)) {
        const levels = pts.map(level);
        if (Math.min(...levels) >= near - 1e-6 || Math.max(...levels) <= far + 1e-6) continue;
        const face = crossings(pts, levels, near);
        const kept = pts.filter((p, i) => levels[i] <= near + 1e-6 && levels[i] >= far - 1e-6).concat(face, far > -Infinity ? crossings(pts, levels, far) : []);
        const shown = hull(kept.map((q) => toSheet(f, q)));
        if (shown.length < 3 || area(shown) < 1e-4) continue;
        const shape = { id: part.id, color: part.color, pts: shown, near: Math.min(near, Math.max(...levels)) };
        const flat = hull(face.map((q) => toSheet(f, q)));
        if (flat.length > 2 && area(flat) > 1e-4) shape.face = flat;
        out.push(shape);
      }
    }
    return out;
  }

  const gridStep = (w) => (w <= 24 ? 1 : w <= 60 ? 2 : w <= 150 ? 6 : [12, 24, 60, 120, 240, 600].find((n) => w <= n * 25) || 1200);

  // The drawing of one sheet: a grid, the ground, the parts, the overall sizes. Coordinates are sheet inches.
  function derive(model, sheet) {
    const f = viewOf(sheet);
    if (!f) return [];
    const win = sheet.win, out = [{ k: 'grid', step: (sheet.rect && sheet.rect.grid) || gridStep(win.w) }];
    if (sheet.kind === 'sheet' && !(sheet.rect && sheet.rect.leaf)) out.push({ k: 'guide', v: win.v0 + win.h * 0.86, text: 'ground line, for elevations' });
    if (free(sheet.kind)) return out;
    out.push({ k: 'label', text: [AXES_SAID[sheet.kind], cutSaid(sheet)].filter(Boolean).join(' · ') });
    if (sheet.kind === 'top') out.push({ k: 'cross', at: [0, 0] });
    const shapes = shapesFor(model, sheet).sort((a, b) => a.near - b.near);
    if (f.ground) out.push({ k: 'line', line: 3, pts: [[win.u0 + win.w * 0.04, 0], [win.u0 + win.w * 0.96, 0]] });
    for (const s of shapes) out.push({ k: 'poly', id: s.id, color: s.color, line: 1, pts: s.pts, holes: s.hole ? [s.hole] : [] });
    for (const s of shapes) if (s.face) out.push({ k: 'poly', id: s.id, color: s.color, line: 3, cut: true, pts: s.face, holes: [] });      // the cut is in front of everything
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
    const f = viewOf(sheet) || VIEWS.front, ASPECT = aspectOf(sheet);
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
    if (free(sheet.kind) || !VIEWS[sheet.kind] || !model.parts.length || (sheet.rect && sheet.rect.hand)) return sheet.win;   // placed by hand: left alone
    const ASPECT = aspectOf(sheet);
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

  Object.assign(V, { reframe, viewOf, cutOf, cutSaid, lookingOf, shapesFor, parseLength, VIEWS, rotate, points, bounds, floating, toSheet, toModel, hull, outline, derive, defaultWindow, growWindow });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
