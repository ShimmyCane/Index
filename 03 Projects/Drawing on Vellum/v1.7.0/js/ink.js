/* Drawing on Vellum: reading the strokes. A stroke is { id, pts: [[u, v, pressure]], t, take }, in sheet inches.
   packageSheet() writes down what was drawn and said, in model inches, for the AI to build from. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./derive.js');

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const r1 = (n) => Math.round(n * 10) / 10 + 0;

  // n points evenly spaced along a stroke, so the pen's speed does not matter.
  function even(p, n) {
    const along = [0];
    for (let i = 1; i < p.length; i++) along.push(along[i - 1] + dist(p[i - 1], p[i]));
    const total = along[along.length - 1];
    let j = 1;
    return Array.from({ length: n }, (_, k) => {
      const s = total * k / n;
      while (j < p.length - 1 && along[j] < s) j++;
      const f = (s - along[j - 1]) / (along[j] - along[j - 1] || 1);
      return [p[j - 1][0] + (p[j][0] - p[j - 1][0]) * f, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * f];
    });
  }

  // What shape a stroke is: a mark, a line, a circle, a box, another closed shape, or freehand.
  // unit is 1% of the sheet's width, so small inventions and big ones are read alike.
  function classify(stroke, unit) {
    const u = unit || 1;
    const p = stroke.pts;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    let path = 0;
    for (let i = 1; i < p.length; i++) path += dist(p[i - 1], p[i]);
    const a = p[0], b = p[p.length - 1], chord = dist(a, b);
    const w = bbox[2] - bbox[0], h = bbox[3] - bbox[1];
    const out = { shape: 'freehand', a, b, bbox, length: path };
    if (path < 3 * u) out.shape = 'mark';
    else if (chord > 2.5 * u && path / chord < 1.08) {
      out.shape = 'line';
      out.length = chord;
      const deg = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180;
      out.direction = deg < 8 || deg > 172 ? 'level' : Math.abs(deg - 90) < 8 ? 'upright' : 'angled';
    } else if (chord < 0.25 * path && w > 2 * u && h > 2 * u) {
      const c = [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
      const radii = even(p, 48).map((q) => dist(q, c)), mean = radii.reduce((s, r) => s + r, 0) / radii.length;
      const spread = Math.sqrt(radii.reduce((s, r) => s + (r - mean) * (r - mean), 0) / radii.length) / mean;
      if (spread < 0.075 && Math.min(w, h) / Math.max(w, h) > 0.75) out.shape = 'circle';
      else out.shape = Math.abs(path - 2 * (w + h)) < 0.25 * 2 * (w + h) ? 'box' : 'closed shape';
    }
    return out;
  }

  // Distance from a point to a filled outline; 0 inside it.
  function away(p, poly) {
    let inside = false, best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) / dy * dx) inside = !inside;
    }
    return inside && poly.length > 2 ? 0 : best;
  }

  // The parts at or right beside a point of the sheet, nearest first.
  function partsAt(model, sheet, p, near) {
    return V.shapesFor(model, sheet).map((o) => ({ id: o.id, d: away(p, o.pts), front: o.near }))
      .filter((x) => x.d <= near).sort((a, b) => a.d - b.d || b.front - a.front).slice(0, 4).map((x) => x.id);
  }

  function readStroke(model, sheet, stroke) {
    const unit = sheet.win.w / 100, c = classify(stroke, unit), f = V.viewOf(sheet);
    const at = (p) => { const m = V.toModel(f, p[0], p[1]); for (const k in m) m[k] = r1(m[k]); return m; };
    const out = { stroke: stroke.id, shape: c.shape };
    const tool = V.tools && V.tools.drawnWith(stroke);
    if (tool) out.drawn_with = tool;
    if (c.direction) out.direction = c.direction;
    const [u0, v0, u1, v1] = c.bbox, middle = [(u0 + u1) / 2, (v0 + v1) / 2];
    const size = { [f.axes[0]]: r1(u1 - u0), [f.axes[1]]: r1(v1 - v0) };
    if (c.shape === 'circle') { out.center = at(middle); out.d = r1((u1 - u0 + v1 - v0) / 2); }
    else if (c.shape === 'box' || c.shape === 'closed shape' || c.shape === 'mark') { out.center = at(middle); out.size = size; }
    else { out.from = at(c.a); out.to = at(c.b); out.length = r1(c.length); }
    if (sheet.kind !== 'sketch') {
      const near = 2 * unit;
      out.touches = out.from ? { from: partsAt(model, sheet, c.a, near), to: partsAt(model, sheet, c.b, near) } : { middle: partsAt(model, sheet, middle, near) };
    }
    return out;
  }

  const WHERE = {
    front: 'front elevation: x is across, z is up. Depth (y) is not shown.',
    side: 'side elevation seen from the right: y is across (back is larger), z is up. Width (x) is not shown.',
    top: 'plan, seen from above: x is across, y is up the sheet. Height (z) is not shown.',
    sketch: 'a free sketch, not a measured view: x across, y up, in inches.',
    sheet: 'not defined yet: x across, y up, in sheet inches. Ask what view it is.',
  };
  const NAMES = { front: 'front elevation', side: 'side elevation', top: 'plan', sketch: 'sketch', sheet: 'not defined yet' };
  const TYPE_NAMES = { section: 'section', detail: 'detail', rcp: 'reflected ceiling plan' };

  // Sheets are lettered A to Z, then A1 to Z1, and so on.
  const letter = (i) => String.fromCharCode(65 + i % 26) + (i >= 26 ? Math.floor(i / 26) : '');
  const letterIndex = (s) => s.charCodeAt(0) - 65 + 26 * Number(s.slice(1) || 0);

  // "This is a plan", "sheet B is a side elevation", "Front view." Returns { kind, letter, words } or null.
  // Only a sentence that names the sheet counts, so "the plan is to add a perch" defines nothing.
  const TYPE = '((?:reflected[ -])?ceiling[ -]plan|rcp|detail|(?:(?:front|top|(?:left |right )?side)[ -])?(?:floor[ -])?(?:plan(?![ -]+to\\b)|elevation)(?:[ -]view)?|(?:front|top|(?:left |right )?side)[ -]view|top[ -]down(?:[ -]view)?|sketch|section|(?:front|side)(?=\\s*(?:[.,;:!?]|$)))';
  const PATH = '(?:(?:skating|skate|animation) )?(?:track|path)(?=\\s*(?:[.,;:!?]|$))';      // an animation follows it
  const NAMING = new RegExp('(?:\\bthis(?: one| sheet| page| drawing)? is|\\bit(?:\'s| is)|\\bhere(?:\'s| is)|\\b(?:sheet|page) [a-z]\\d{0,3}(?:\\.\\d{1,3})* is|(?:^|[.,;!?]\\s*)(?:(?:and|now|okay|so) )?[a-z]\\d{0,3}(?:\\.\\d{1,3})* is)\\s+(?:(?:a|an|the|my) )?(?:' + TYPE + '\\b|(' + PATH + '))', 'g');
  const BARE = new RegExp('(?:^|[.;!?]\\s*)(?:(?:a|an) )?' + TYPE + '(?=\\s*(?:[.,;:!?]|$| of\\b))', 'g');
  function readDefinition(text) {
    const heard = { bee: 'b', be: 'b', sea: 'c', see: 'c', dee: 'd' }, digits = { one: '1', two: '2', three: '3' };
    const clean = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim()
      .replace(/\b(sheet|page) (bee|be|sea|see|dee)\b/g, (m, s, l) => `${s} ${heard[l]}`)
      .replace(/\b(sheet|page) ([a-z]) (one|two|three|\d)\b/g, (m, s, l, d) => `${s} ${l}${digits[d] || d}`);
    const found = [...clean.matchAll(NAMING), ...clean.matchAll(BARE)].sort((x, y) => x.index - y.index);
    if (!found.length) return null;
    const hit = found[found.length - 1], type = hit[1] || '';
    const kind = !type ? 'track' : /ceiling|rcp/.test(type) ? 'rcp' : /section/.test(type) ? 'section' : /detail/.test(type) ? 'detail' : /side|left|right/.test(type) ? 'side' : /front/.test(type) ? 'front' : /plan|top/.test(type) ? 'top' : /elevation/.test(type) ? 'front' : 'sketch';
    const named = /(?:sheet|page) ([a-z]\d{0,3}(?:\.\d{1,3})*)\b/.exec(clean) || /(?:^|[.,;!?]\s*)(?:(?:and|now|okay|so) )?([a-z]\d{0,3}(?:\.\d{1,3})*) is\b/.exec(clean);
    return { kind, letter: named ? named[1].toUpperCase() : null, words: hit[0].replace(/^[.,;!?]\s*/, '') };
  }

  // Words, dimensions and hatches added with the CAD tools (js/cad.js). They describe the drawing; they are not lines of it.
  const ADDED = ['note', 'dim', 'hatch'];
  function readAnnotations(sheet) {
    const f = V.viewOf(sheet) || V.VIEWS.front, [x, y] = f.axes;
    const at = (p) => { const m = V.toModel(f, p[0], p[1]); return { [x]: r1(m[x]), [y]: r1(m[y]) }; };
    return (sheet.strokes || []).filter((s) => !s.built && ADDED.includes(s.tool)).map((s) => {
      const p = s.pts;
      if (s.tool === 'note') return { id: s.id, kind: 'text', says: s.text, about: at(p[0]) };
      if (s.tool === 'hatch') {
        const all = p.map(at), span = (k) => r1(Math.max(...all.map((q) => q[k])) - Math.min(...all.map((q) => q[k])));
        return { id: s.id, kind: 'hatch', material: s.pattern, middle: at([p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]), size: { [x]: span(x), [y]: span(y) } };
      }
      if (s.mode === 'angular') {
        const [v, a, b, way] = p, turn = (q) => Math.atan2(q[1] - v[1], q[0] - v[0]), round = (n) => (n + 4 * Math.PI) % (2 * Math.PI);
        const sweep = round(turn(b) - turn(a)), degrees = (round(turn(way) - turn(a)) <= sweep ? sweep : 2 * Math.PI - sweep) * 180 / Math.PI;
        return { id: s.id, kind: 'dimension', degrees: r1(degrees), corner: at(v), from: at(a), to: at(b) };
      }
      const long = s.mode === 'ortho' ? Math.abs(s.orient === 'v' ? p[1][1] - p[0][1] : p[1][0] - p[0][0]) : dist(p[0], p[1]);
      return { id: s.id, kind: 'dimension', reads: V.formatLength(long), length: r1(long), from: at(p[0]), to: at(p[1]) };
    });
  }

  // What one sheet says, without the model. Words are tied to the strokes drawn within 5 seconds of them.
  function sheetData(model, sheet) {
    const strokes = (sheet.strokes || []).filter((s) => !s.built && s.tool !== 'scale' && !ADDED.includes(s.tool));      // a kept measurement is not part of the model
    const said = (sheet.speech || []).map((w) => ({
      said: w.text,
      while_drawing: strokes.filter((s) => s.take === w.take && s.t != null && Math.abs(s.t - w.t) < 5000).map((s) => s.id),
    }));
    const pictures = readPictures(sheet);
    const out = {
      sheet: sheet.letter, id: sheet.id, name: sheet.rect && sheet.rect.named ? sheet.name : undefined, view: sheet.kind, type: (sheet.rect && sheet.rect.type) || undefined, definition: (sheet.rect && TYPE_NAMES[sheet.rect.type]) || NAMES[sheet.kind], seen: WHERE[sheet.kind],
      defined_by: sheet.def ? sheet.def.how : undefined, paper_width: sheet.win.w, drawn_on_revision: sheet.made_at,
      note: sheet.note || '',
      said,
      strokes: strokes.map((s) => readStroke(model, sheet, s)),
    };
    if (V.cutSaid(sheet)) out.cut = { said: V.cutSaid(sheet), looking: V.lookingOf(sheet) || 'down', at: (V.cutOf(sheet) || {}).pos, depth: (V.cutOf(sheet) || {}).depth };
    if (pictures.length) out.pictures = pictures;
    const added = readAnnotations(sheet);
    if (added.length) out.annotations = added;
    return out;
  }
  const UNITS = 'inches, x width, y depth (front to back), z up';
  const hasSomething = (s) => s.kind !== 'view' && !(s.rect && (s.rect.track || s.rect.leaf || s.rect.set)) && (    // a skating track, a print and the marks on it are not part of the model
    (s.strokes || []).some((x) => !x.built && x.tool !== 'scale') || (s.note || '').trim() || (s.speech || []).length || ((s.rect && s.rect.pics) || []).length > 0);
  // The pictures on a sheet, in the same inches as its strokes (up is +, as in readStroke). Corners in model inches.
  function readPictures(sheet) {
    const f = V.viewOf(sheet) || V.VIEWS.front, [x, y] = f.axes;
    return ((sheet.rect && sheet.rect.pics) || []).map((p) => {
      const a = V.toModel(f, p.u, p.v), b = V.toModel(f, p.u + p.w, p.v + p.h);
      return { name: p.name, kind: p.kind, left: r1(Math.min(a[x], b[x])), top: r1(Math.max(a[y], b[y])), width: r1(Math.abs(b[x] - a[x])), height: r1(Math.abs(b[y] - a[y])) };
    });
  }

  // One sheet with the model: what the database holds for each sent sheet.
  const packageSheet = (model, sheet) => Object.assign(sheetData(model, sheet), { units: UNITS, model: { parts: model.parts } });
  // The whole board: every sheet with something on it, in letter order, and the model once.
  function packageBoard(model, sheets, invention) {
    return {
      invention, units: UNITS,
      sheets: sheets.filter((s) => !s.partial && hasSomething(s)).sort((a, b) => (V.numbers ? V.numbers.compare(a.letter, b.letter) : letterIndex(a.letter) - letterIndex(b.letter))).map((s) => {
        const under = s.rect && s.rect.on && sheets.find((b) => b.id === s.rect.on && b.kind !== 'view' && !b.rect.deleted && !b.rect.archived);
        return under ? Object.assign(sheetData(model, s), { lies_on: under.letter }) : sheetData(model, s);
      }),
      model: { parts: model.parts },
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

  Object.assign(V, { NAMES, letter, letterIndex, readDefinition, classify, partsAt, readStroke, readPictures, hasSomething, packageSheet, packageBoard, readReply });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
