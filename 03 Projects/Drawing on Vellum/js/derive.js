/* Drawing on Vellum: plans, elevations, sections and 3-D boxes, computed from the model. Nothing here is edited by
   hand. Pure: runs in the page and in Node. Sheet coordinates are inches with y down (as Quick Detail draws);
   the model is Z up. Every drawing sheet has one frame, and only toSheet and toModel convert between them. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./model.js');

  const PLAN_CUT = 48;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // face = the side of the building an elevation shows ('south' is seen from the south, looking north).
  const ELEVATIONS = {
    south: { u: [1, 0, 0], toward: [0, -1, 0] },
    north: { u: [-1, 0, 0], toward: [0, 1, 0] },
    east: { u: [0, 1, 0], toward: [1, 0, 0] },
    west: { u: [0, -1, 0], toward: [-1, 0, 0] },
  };

  function frameFor(sheet) {
    if (sheet.kind === 'plan') return { kind: 'plan', o: [0, 0, PLAN_CUT], u: [1, 0, 0], v: [0, -1, 0], toward: [0, 0, 1] };
    const face = sheet.kind === 'section' ? 'south' : sheet.face || 'south';
    const e = ELEVATIONS[face];
    const frame = { kind: sheet.kind, face, o: [0, 0, 0], u: e.u, v: [0, 0, -1], toward: e.toward };
    // A section is cut at y = cut and looks north.
    if (sheet.kind === 'section') { frame.cut = sheet.cut === undefined ? 72 : sheet.cut; frame.o = [0, frame.cut, 0]; }
    return frame;
  }
  const toSheet = (f, p) => { const d = [p[0] - f.o[0], p[1] - f.o[1], p[2] - f.o[2]]; return [dot(d, f.u) + 0, dot(d, f.v) + 0]; };
  const toModel = (f, su, sv) => [0, 1, 2].map((i) => f.o[i] + su * f.u[i] + sv * f.v[i] + 0);

  // Walls that meet at a corner are lengthened by half the other wall's thickness, so the corner closes.
  function wallEnds(model, w) {
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
    const ext = (p) => model.walls.reduce((m, o) => (o.id !== w.id && (near(o.start, p) || near(o.end, p)) ? Math.max(m, o.thickness / 2) : m), 0);
    return [-ext(w.start), V.wallLength(w) + ext(w.end)];
  }
  function along(w) {
    const len = V.wallLength(w);
    const dir = [(w.end[0] - w.start[0]) / len, (w.end[1] - w.start[1]) / len];
    const nrm = [-dir[1], dir[0]];
    return { dir, nrm, at: (s, off = 0, z = 0) => [w.start[0] + dir[0] * s + nrm[0] * off, w.start[1] + dir[1] * s + nrm[1] * off, z] };
  }
  // The pieces of [a, b] left after taking out the gaps.
  function spans(a, b, gaps) {
    const out = [];
    let at = a;
    for (const [g0, g1] of gaps.slice().sort((x, y) => x[0] - y[0])) {
      if (g0 > at) out.push([at, Math.min(g0, b)]);
      at = Math.max(at, g1);
    }
    if (at < b) out.push([at, b]);
    return out;
  }
  const openingsOf = (model, w) => model.openings.filter((o) => o.wall === w.id);

  function inward(model, w) {
    const a = along(w);
    const pts = model.floors.length ? model.floors.map((f) => [f.x + f.w / 2, f.y + f.d / 2]) : model.walls.map((x) => x.start);
    const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
    const mid = a.at(V.wallLength(w) / 2);
    return (c[0] - mid[0]) * a.nrm[0] + (c[1] - mid[1]) * a.nrm[1] >= 0 ? 1 : -1;
  }

  // ---------- plan -------------------------------------------------------
  function plan(model, f) {
    const out = [];
    const S = (p) => toSheet(f, p);
    for (const fl of model.floors) out.push({ k: 'poly', id: fl.id, fill: 'floor', pts: [[fl.x, fl.y, 0], [fl.x + fl.w, fl.y, 0], [fl.x + fl.w, fl.y + fl.d, 0], [fl.x, fl.y + fl.d, 0]].map(S) });
    for (const s of model.solids) {
      const c = corners(s).slice(0, 4).map(S);
      out.push({ k: 'poly', id: s.id, fill: 'solid', line: 1, pts: c, dash: s.center[2] - s.size[2] / 2 >= PLAN_CUT });
    }
    for (const w of model.walls) {
      const a = along(w), t = w.thickness / 2, [s0, s1] = wallEnds(model, w);
      const ops = openingsOf(model, w);
      const cut = ops.filter((o) => o.sill < PLAN_CUT && o.head > PLAN_CUT);
      if (w.height > PLAN_CUT) {
        for (const [p, q] of spans(s0, s1, cut.map((o) => [o.offset, o.offset + o.width]))) {
          out.push({ k: 'poly', id: w.id, fill: 'cut', pts: [a.at(p, -t), a.at(q, -t), a.at(q, t), a.at(p, t)].map(S) });
        }
      } else out.push({ k: 'poly', id: w.id, fill: 'solid', line: 1, pts: [a.at(s0, -t), a.at(s1, -t), a.at(s1, t), a.at(s0, t)].map(S) });
      for (const o of ops) {
        const p = o.offset, q = o.offset + o.width;
        if (o.kind === 'door') {
          const side = inward(model, w);
          const hinge = a.at(p, t * side), open = a.at(p, (t + o.width) * side), shut = a.at(q, t * side);
          out.push({ k: 'line', id: o.id, line: 2, pts: [S(hinge), S(open)] });
          const c = S(hinge), r = o.width, ang = (pt) => Math.atan2(S(pt)[1] - c[1], S(pt)[0] - c[0]);
          let a0 = ang(shut), a1 = ang(open);
          let sweep = a1 - a0;
          while (sweep > Math.PI) sweep -= 2 * Math.PI;
          while (sweep < -Math.PI) sweep += 2 * Math.PI;
          out.push({ k: 'arc', id: o.id, line: 1, c, r, a0, a1: a0 + sweep });
          out.push({ k: 'poly', id: o.id, line: 1, pts: [a.at(p, -t), a.at(q, -t), a.at(q, t), a.at(p, t)].map(S), dash: true });
        } else {
          for (const off of [-t, 0, t]) out.push({ k: 'line', id: o.id, line: 1, pts: [S(a.at(p, off)), S(a.at(q, off))] });
          for (const s of [p, q]) out.push({ k: 'line', id: o.id, line: 2, pts: [S(a.at(s, -t)), S(a.at(s, t))] });
        }
      }
    }
    // Overall sizes, wall centre to wall centre.
    if (model.walls.length) {
      const xs = model.walls.flatMap((w) => [w.start[0], w.end[0]]), ys = model.walls.flatMap((w) => [w.start[1], w.end[1]]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      out.push({ k: 'dim', p1: S([x0, y0, 0]), p2: S([x1, y0, 0]), off: 24, text: V.formatLength(x1 - x0) });
      out.push({ k: 'dim', p1: S([x0, y0, 0]), p2: S([x0, y1, 0]), off: -24, text: V.formatLength(y1 - y0) });
    }
    return out;
  }

  // ---------- elevations and sections ------------------------------------
  function corners(s) {
    const a = (s.rotation_z || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    const out = [];
    for (const dz of [-0.5, 0.5]) for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const x = dx * s.size[0], y = dy * s.size[1];
      out.push([s.center[0] + x * c - y * n, s.center[1] + x * n + y * c, s.center[2] + dz * s.size[2]]);
    }
    return out;
  }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => list.reduce((h, q) => { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); return h; }, []);
    const lower = half(p), upper = half(p.slice().reverse());
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  }
  const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

  function elevation(model, f) {
    const section = f.kind === 'section';
    const layers = []; // { depth, prims }
    for (const fl of model.floors) {
      if (section && fl.y + fl.d < f.cut) continue;
      const us = [[fl.x, fl.y, 0], [fl.x + fl.w, fl.y, 0], [fl.x + fl.w, fl.y + fl.d, 0]].map((p) => toSheet(f, p)[0]);
      layers.push({ depth: -1e9, prims: [{ k: 'poly', id: fl.id, fill: section ? 'cut' : 'solid', line: 1, pts: rect(Math.min(...us), 0, Math.max(...us), fl.thickness) }] });
    }
    for (const s of model.solids) {
      const c = corners(s);
      if (section && Math.max(...c.map((p) => p[1])) < f.cut) continue;
      layers.push({ depth: dot(s.center, f.toward), prims: [{ k: 'poly', id: s.id, fill: 'solid', line: 1, pts: hull(c.map((p) => toSheet(f, p))) }] });
    }
    for (const w of model.walls) {
      const a = along(w);
      let [s0, s1] = wallEnds(model, w);
      if (section) { // keep only the part beyond the cut (y >= cut)
        if (Math.abs(a.dir[1]) < 1e-6) { if (w.start[1] < f.cut - w.thickness / 2) continue; }
        else {
          const sc = (f.cut - w.start[1]) / a.dir[1];
          if (a.dir[1] > 0) s0 = Math.max(s0, sc); else s1 = Math.min(s1, sc);
          if (s1 <= s0) continue;
        }
      }
      const U = (s) => toSheet(f, a.at(s))[0];
      const prims = [];
      const edgeOn = Math.abs(U(s1) - U(s0)) < w.thickness;
      if (edgeOn) {
        const u = U((s0 + s1) / 2);
        prims.push({ k: 'poly', id: w.id, fill: 'wall', line: 1, pts: rect(u - w.thickness / 2, -w.height, u + w.thickness / 2, 0) });
      } else {
        const ops = openingsOf(model, w).filter((o) => o.offset < s1 && o.offset + o.width > s0);
        const box = (o) => { const p = U(Math.max(o.offset, s0)), q = U(Math.min(o.offset + o.width, s1)); return rect(Math.min(p, q), -o.head, Math.max(p, q), -o.sill); };
        prims.push({ k: 'poly', id: w.id, fill: 'wall', line: 2, pts: rect(Math.min(U(s0), U(s1)), -w.height, Math.max(U(s0), U(s1)), 0), holes: ops.map(box) });
        for (const o of ops) {
          const b = box(o);
          prims.push({ k: 'poly', id: o.id, fill: o.kind === 'window' ? 'glass' : null, line: 2, pts: b });
          const mid = (b[0][0] + b[1][0]) / 2;
          if (o.kind === 'window') prims.push({ k: 'line', id: o.id, line: 1, pts: [[mid, b[0][1]], [mid, b[2][1]]] });
          else prims.push({ k: 'arc', id: o.id, line: 1, c: [b[1][0] - 4, -36], r: 1.5, a0: 0, a1: Math.PI * 2 });
        }
      }
      layers.push({ depth: dot(a.at((s0 + s1) / 2), f.toward), prims, wall: w, edgeOn });
    }
    layers.sort((a, b) => a.depth - b.depth); // farthest first
    const out = layers.flatMap((l) => l.prims);
    if (section) { // what the knife passes through
      for (const w of model.walls) {
        const a = along(w), [s0, s1] = wallEnds(model, w);
        if (Math.abs(a.dir[1]) < 1e-6) continue;
        const s = (f.cut - w.start[1]) / a.dir[1];
        if (s < s0 || s > s1) continue;
        const u = toSheet(f, a.at(s))[0], half = w.thickness / 2 / Math.abs(a.dir[1]);
        const gaps = openingsOf(model, w).filter((o) => s > o.offset && s < o.offset + o.width).map((o) => [o.sill, o.head]);
        for (const [z0, z1] of spans(0, w.height, gaps)) out.push({ k: 'poly', id: w.id, fill: 'cut', pts: rect(u - half, -z1, u + half, -z0) });
        for (const o of openingsOf(model, w).filter((x) => s > x.offset && s < x.offset + x.width)) {
          out.push({ k: 'line', id: o.id, line: 1, pts: [[u, -o.head], [u, -o.sill]] });
        }
      }
    }
    const all = out.filter((p) => p.pts).flatMap((p) => p.pts);
    if (all.length) {
      const u0 = Math.min(...all.map((p) => p[0])), u1 = Math.max(...all.map((p) => p[0]));
      const top = Math.min(...all.map((p) => p[1]));
      out.push({ k: 'line', line: 3, pts: [[u0 - 12, 0], [u1 + 12, 0]] });
      out.push({ k: 'dim', p1: [u0, 0], p2: [u0, top], off: -18, text: V.formatLength(-top) });
      // Sizes of the openings on the wall nearest the viewer.
      const facing = layers.filter((l) => l.wall && !l.edgeOn);
      const front = section ? null : facing[facing.length - 1];
      if (front) for (const p of front.prims.filter((x) => x.k === 'poly' && x.id !== front.wall.id)) {
        const o = model.openings.find((x) => x.id === p.id);
        out.push({ k: 'text', id: o.id, at: [(p.pts[0][0] + p.pts[1][0]) / 2, p.pts[0][1] - 5], size: 5, text: `${V.formatLength(o.width)} × ${V.formatLength(o.head - o.sill)}` });
      }
    }
    return out;
  }

  function derive(model, sheet) {
    const f = frameFor(sheet);
    return sheet.kind === 'plan' ? plan(model, f) : elevation(model, f);
  }

  // The window of the sheet (in sheet inches) when it is first made. It stays fixed, so strokes stay put.
  function defaultWindow(model, sheet) {
    const pts = derive(model, sheet).flatMap((p) => p.pts || (p.p1 ? [p.p1, p.p2] : []));
    if (!pts.length) return { u0: -48, v0: -48, w: 288, h: 207 };
    let u0 = Math.min(...pts.map((p) => p[0])) - 48, u1 = Math.max(...pts.map((p) => p[0])) + 48;
    let v0 = Math.min(...pts.map((p) => p[1])) - 36, v1 = Math.max(...pts.map((p) => p[1])) + 48;
    const aspect = 640 / 460; // the sheet's shape on the board
    const w = u1 - u0, h = v1 - v0;
    if (w / h < aspect) { u0 -= (h * aspect - w) / 2; return { u0, v0, w: h * aspect, h }; }
    v0 -= (w / aspect - h) / 2;
    return { u0, v0, w, h: w / aspect };
  }

  // The model as boxes, in the shape Make 3D uses (type, dimensions, position = centre, rotation_z).
  // The edges a person would see on a wall: its two faces, its ends and the holes in it. The boxes that make a
  // wall up have joins between them that are not real, so the 3-D view does not outline those.
  function wallEdges(model, w) {
    const a = along(w), [s0, s1] = wallEnds(model, w), t = w.thickness / 2, h = w.height, out = [];
    const line = (s, n, z, s2, n2, z2) => out.push([a.at(s, n, z), a.at(s2, n2, z2)]);
    const ops = openingsOf(model, w);
    for (const n of [-t, t]) {
      line(s0, n, h, s1, n, h);
      for (const [p, q] of spans(s0, s1, ops.filter((o) => o.sill <= 0).map((o) => [o.offset, o.offset + o.width]))) line(p, n, 0, q, n, 0);
      for (const s of [s0, s1]) line(s, n, 0, s, n, h);
      for (const o of ops) {
        const p = o.offset, q = p + o.width;
        line(p, n, o.head, q, n, o.head);
        if (o.sill > 0) line(p, n, o.sill, q, n, o.sill);
        for (const s of [p, q]) line(s, n, o.sill, s, n, o.head);
      }
    }
    for (const s of [s0, s1]) for (const z of [0, h]) line(s, -t, z, s, t, z);
    for (const o of ops) for (const s of [o.offset, o.offset + o.width]) for (const z of [o.sill, o.head]) line(s, -t, z, s, t, z);
    return out;
  }
  function boxes(model) {
    const out = [];
    const add = (of, part, kind, size, position, rot) => out.push({ uuid: `${of}:${part}`, of, kind, type: 'box', dimensions: size, position, rotation_z: rot || 0 });
    for (const f of model.floors) add(f.id, 'slab', 'floor', [f.w, f.d, f.thickness], [f.x + f.w / 2, f.y + f.d / 2, -f.thickness / 2]);
    for (const s of model.solids) add(s.id, 'body', 'solid', s.size, s.center, s.rotation_z);
    for (const w of model.walls) {
      const a = along(w), rot = Math.atan2(a.dir[1], a.dir[0]) * 180 / Math.PI, [s0, s1] = wallEnds(model, w);
      const piece = (part, p, q, z0, z1) => { if (q - p > 0.01 && z1 - z0 > 0.01) add(w.id, part, 'wall', [q - p, w.thickness, z1 - z0], a.at((p + q) / 2, 0, (z0 + z1) / 2), rot); };
      const ops = openingsOf(model, w);
      // Split the wall where openings start and end; in each strip, fill the heights no opening takes.
      const cuts = [s0, s1, ...ops.flatMap((o) => [o.offset, o.offset + o.width])].filter((s) => s >= s0 && s <= s1).sort((x, y) => x - y);
      let n = 0;
      const first = out.length;
      for (let i = 0; i + 1 < cuts.length; i++) {
        const p = cuts[i], q = cuts[i + 1], mid = (p + q) / 2;
        if (q - p <= 0.01) continue;
        const gaps = ops.filter((o) => mid > o.offset && mid < o.offset + o.width).map((o) => [o.sill, o.head]);
        for (const [z0, z1] of spans(0, w.height, gaps)) piece(`p${++n}`, p, q, z0, z1);
      }
      out.slice(first).forEach((b, i) => { b.edges = i ? [] : wallEdges(model, w); }); // one outline for the whole wall
      for (const o of ops.filter((x) => x.kind === 'window')) add(o.id, 'glass', 'glass', [o.width, 0.5, o.head - o.sill], a.at(o.offset + o.width / 2, 0, (o.sill + o.head) / 2), rot);
    }
    return out;
  }

  Object.assign(V, { PLAN_CUT, frameFor, toSheet, toModel, derive, defaultWindow, boxes, wallEnds, along, inward, openingsOf });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
