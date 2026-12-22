/* Drawing on Vellum: reading the strokes. A stroke is { id, pts: [[u, v, pressure]], t, take }, in sheet inches.
   packageSheet() writes down what was drawn and said, in model inches, for the AI to build from. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./derive.js');

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const r1 = (n) => Math.round(n * 10) / 10 + 0;

  // What shape a stroke is: a mark, a line, a box, another closed shape, or freehand.
  function classify(stroke) {
    const p = stroke.pts;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    let path = 0;
    for (let i = 1; i < p.length; i++) path += dist(p[i - 1], p[i]);
    const a = p[0], b = p[p.length - 1], chord = dist(a, b);
    const w = bbox[2] - bbox[0], h = bbox[3] - bbox[1];
    const out = { shape: 'freehand', a, b, bbox, length: path };
    if (path < 8) out.shape = 'mark';
    else if (chord > 6 && path / chord < 1.08) {
      out.shape = 'line';
      out.length = chord;
      const deg = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180;
      out.direction = deg < 8 || deg > 172 ? 'level' : Math.abs(deg - 90) < 8 ? 'upright' : 'angled';
    } else if (chord < 0.2 * path && w > 6 && h > 6) {
      out.shape = Math.abs(path - 2 * (w + h)) < 0.25 * 2 * (w + h) ? 'box' : 'closed shape';
    }
    return out;
  }

  // The wall a plan point is nearest to, and how far along it.
  function nearestWall(model, p) {
    let best = null;
    for (const w of model.walls) {
      const a = V.along(w), len = V.wallLength(w);
      const s = Math.max(0, Math.min(len, (p[0] - w.start[0]) * a.dir[0] + (p[1] - w.start[1]) * a.dir[1]));
      const d = dist(p, a.at(s));
      if (!best || d < best.distance) best = { wall: w.id, along: r1(s), distance: r1(d) };
    }
    return best;
  }

  // On an elevation, the walls that face the viewer, nearest first, with the offsets a box would cover.
  function wallsFacing(model, frame) {
    return model.walls.filter((w) => {
      const a = V.along(w);
      return Math.abs(a.dir[0] * frame.u[0] + a.dir[1] * frame.u[1]) > 0.98;
    }).sort((x, y) => (y.start[0] * frame.toward[0] + y.start[1] * frame.toward[1]) - (x.start[0] * frame.toward[0] + x.start[1] * frame.toward[1]));
  }

  function readStroke(model, sheet, stroke) {
    const f = V.frameFor(sheet), c = classify(stroke);
    const m = (p) => V.toModel(f, p[0], p[1]).map(r1);
    const out = { stroke: stroke.id, shape: c.shape };
    if (c.direction) out.direction = c.direction;
    if (sheet.kind === 'plan') {
      out.from = m(c.a).slice(0, 2);
      out.to = m(c.b).slice(0, 2);
      out.length = r1(c.length);
      out.box = { min: m([c.bbox[0], c.bbox[3]]).slice(0, 2), max: m([c.bbox[2], c.bbox[1]]).slice(0, 2) };
      out.nearest = { start: nearestWall(model, out.from), end: nearestWall(model, out.to) };
    } else {
      out.width = r1(c.bbox[2] - c.bbox[0]);
      out.z = [r1(-c.bbox[3]), r1(-c.bbox[1])];
      const wall = wallsFacing(model, f)[0];
      if (wall) {
        const a = V.along(wall);
        const s = [c.bbox[0], c.bbox[2]].map((u) => { const p = V.toModel(f, u, 0); return (p[0] - wall.start[0]) * a.dir[0] + (p[1] - wall.start[1]) * a.dir[1]; });
        out.on_wall = { wall: wall.id, offset: r1(Math.min(...s)), width: r1(Math.abs(s[1] - s[0])) };
      }
    }
    return out;
  }

  // Everything the AI needs from one sheet. Words are tied to the strokes drawn within 5 seconds of them.
  function packageSheet(model, sheet) {
    const strokes = (sheet.strokes || []).filter((s) => !s.built);
    const said = (sheet.speech || []).map((w) => ({
      said: w.text,
      while_drawing: strokes.filter((s) => s.take === w.take && s.t != null && Math.abs(s.t - w.t) < 5000).map((s) => s.id),
    }));
    return {
      sheet: sheet.id, kind: sheet.kind, face: sheet.face, cut: sheet.cut, drawn_on_revision: sheet.made_at,
      units: 'inches, x east, y north, z up',
      note: sheet.note || '',
      said,
      strokes: strokes.map((s) => readStroke(model, sheet, s)),
      model: { walls: model.walls, openings: model.openings, floors: model.floors, solids: model.solids },
    };
  }

  // Reads a reply from an AI: { reply, operations: [...] } or just the list. Returns { ops, reply, refused }.
  function readReply(model, text) {
    const clean = String(text).replace(/^[\s\S]*?```(?:json)?\s*/i, (m) => (m.includes('```') ? '' : m)).replace(/```[\s\S]*$/, '').trim();
    let data;
    try { data = JSON.parse(clean); } catch (e) { throw new Error('That is not JSON. Paste the whole reply.'); }
    const list = Array.isArray(data) ? data : data.operations;
    if (!Array.isArray(list)) throw new Error('No "operations" list in that reply.');
    const ops = [], refused = [];
    let m = model;
    for (const op of list) {
      try { m = V.applyOp(m, op); ops.push(op); } catch (e) { refused.push(`${(op && op.id) || '?'}: ${e.message}`); }
    }
    return { ops, reply: (data && data.reply) || '', refused };
  }

  Object.assign(V, { classify, nearestWall, wallsFacing, readStroke, packageSheet, readReply });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
