/* Drawing on Vellum: what was drawn and said, in words and inches, for an AI to build from; and reading its reply.
   In the package the vertical is positive upward. Shading, traces of prints and pictures' contents are left out. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) for (const f of ['model', 'units', 'numbers', 'sheets', 'views', 'items', 'reading']) require(`./${f}.js`);
  const UNITS = 'inches, x width, y depth (front to back), z up';
  const r1 = (n) => Math.round(n * 10) / 10 + 0;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const WHERE = {
    front: 'x is across, z is up. Depth (y) is not shown.', side: 'y is across (back is larger), z is up. Width (x) is not shown.',
    top: 'seen from above: x is across, y is up the sheet. Height (z) is not shown.',
    line: 'a section drawn on a plan: "along" runs along the cut from its middle, z is up.',
    sketch: 'not a measured view: across and up, in sheet inches.', blank: 'not defined yet: across and up, in sheet inches. Ask what view it is.',
  };
  const PENS = { hb: 'HB pencil', h2: '2H pencil', b2: '2B pencil', fine: '0.25 pen', bold: '0.70 pen', marker: 'grey marker', cpen: 'colour pen' };

  // How this sheet's inches are said: at([u, v]) and size(du, dv), by axis name.
  function words(sheet) {
    const name = V.sheets.kindOf(sheet).view, line = sheet.cut && sheet.cut.line, f = V.views.viewOf(sheet);
    const axes = !name ? ['across', 'up'] : line && name !== 'top' ? ['along', 'z'] : { front: ['x', 'z'], side: ['y', 'z'], top: ['x', 'y'] }[name];
    const k = f && !line && f.u.some((n) => n < 0) ? -1 : 1;
    return {
      seen: WHERE[!name ? (sheet.kind === 'blank' ? 'blank' : 'sketch') : line && name !== 'top' ? 'line' : name],
      at: (p) => ({ [axes[0]]: r1(p[0] * k), [axes[1]]: r1(-p[1]) }),
      size: (u, v) => ({ [axes[0]]: r1(Math.abs(u)), [axes[1]]: r1(Math.abs(v)) }),
    };
  }
  // The parts at or right beside a point of the sheet, nearest first.
  const partsAt = (shapes, p, near) => shapes.map((o) => ({ id: o.id, d: V.reading.away(p, o.pts), front: o.near }))
    .filter((x) => x.d <= near).sort((a, b) => a.d - b.d || b.front - a.front).slice(0, 4).map((x) => x.id);

  function line(sheet, shapes, it) {
    const unit = sheet.window.w / 100, c = V.reading.classify(it.pts, unit), w = words(sheet), out = { stroke: it.id, shape: c.shape };
    if (PENS[it.pen]) out.drawn_with = PENS[it.pen];
    if (c.direction) out.direction = c.direction;
    const [u0, v0, u1, v1] = c.bbox, middle = [(u0 + u1) / 2, (v0 + v1) / 2];
    if (c.shape === 'circle') Object.assign(out, { center: w.at(middle), d: r1((u1 - u0 + v1 - v0) / 2) });
    else if (['box', 'closed shape', 'mark'].includes(c.shape)) Object.assign(out, { center: w.at(middle), size: w.size(u1 - u0, v1 - v0) });
    else Object.assign(out, { from: w.at(c.a), to: w.at(c.b), length: r1(c.length) });
    if (shapes.length) out.touches = out.from ? { from: partsAt(shapes, c.a, 2 * unit), to: partsAt(shapes, c.b, 2 * unit) } : { middle: partsAt(shapes, middle, 2 * unit) };
    return out;
  }
  // Shapes drafted with a tool: sizes are exact.
  const DRAFTED = {
    line: (it, w) => ({ shape: 'line', from: w.at(it.a), to: w.at(it.b), length: r1(dist(it.a, it.b)) }),
    rect: (it, w, mid) => ({ shape: 'box', center: w.at(mid), size: w.size(it.w, it.h), turned: it.angle ? r1(-it.angle * 180 / Math.PI) : undefined }),
    circle: (it, w) => ({ shape: 'circle', center: w.at(it.c), d: r1(it.r * 2) }),
    arc: (it, w) => ({ shape: 'arc', center: w.at(it.c), radius: r1(it.r) }),
    poly: (it, w) => ({ shape: it.closed ? 'closed shape' : 'bent line', points: it.pts.map(w.at) }),
  };
  function annotation(it, w, box) {
    if (it.kind === 'text') return { id: it.id, kind: 'text', says: it.text, about: w.at(it.leader && it.leader.length ? it.leader[0] : it.at) };
    if (it.kind === 'hatch') {
      const [u0, v0, u1, v1] = box;
      return { id: it.id, kind: 'hatch', material: it.pattern, middle: w.at([(u0 + u1) / 2, (v0 + v1) / 2]), size: w.size(u1 - u0, v1 - v0) };
    }
    if (it.mode === 'angular') {
      const turn = (q) => Math.atan2(q[1] - it.vertex[1], q[0] - it.vertex[0]), round = (n) => (n + 4 * Math.PI) % (2 * Math.PI);
      const sweep = round(turn(it.b) - turn(it.a)), deg = (round(turn(it.at) - turn(it.a)) <= sweep ? sweep : 2 * Math.PI - sweep) * 180 / Math.PI;
      return { id: it.id, kind: 'dimension', degrees: r1(deg), corner: w.at(it.vertex) };
    }
    const long = it.mode === 'ortho' ? Math.abs(it.orient === 'v' ? it.b[1] - it.a[1] : it.b[0] - it.a[0]) : dist(it.a, it.b);
    return { id: it.id, kind: 'dimension', reads: V.units.format(long), length: r1(long), from: w.at(it.a), to: w.at(it.b) };
  }

  const LEFT_OUT = (it) => it.back || it.built || ['measure', 'cutline'].includes(it.kind);
  // project: { sheets, items(id), words, model, name }. What one sheet says, without the model.
  function sheetData(project, sheet) {
    const w = words(sheet), items = project.items(sheet.id).filter((it) => !LEFT_OUT(it)), shapes = V.views.viewOf(sheet) ? V.views.shapes(project.model, sheet) : [];
    const strokes = [], annotations = [], pictures = [];
    for (const it of items) {
      const box = V.items.box(it), mid = box && [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      if (it.kind === 'ink') strokes.push(line(sheet, shapes, it));
      else if (DRAFTED[it.kind]) strokes.push(Object.assign({ stroke: it.id, exact: true }, DRAFTED[it.kind](it, w, mid)));
      else if (['text', 'dim', 'hatch'].includes(it.kind)) annotations.push(annotation(it, w, box));
      else if (it.kind === 'picture') pictures.push({ name: it.name, middle: w.at(mid), size: w.size(it.w, it.h) });
    }
    const drawn = new Set(strokes.map((s) => s.stroke)), kind = V.sheets.kindOf(sheet), cut = V.views.cutSaid(sheet);
    const said = project.words.filter((q) => q.sheet === sheet.id).sort((a, b) => (a.at || 0) - (b.at || 0))
      .map((q) => ({ said: q.text, while_drawing: (q.items || []).filter((id) => drawn.has(id)) }));
    const under = sheet.liesOn && project.sheets.find((s) => s.id === sheet.liesOn), copy = sheet.copyOf && project.sheets.find((s) => s.id === sheet.copyOf);
    const out = {
      sheet: sheet.number, id: sheet.id, name: sheet.name || undefined, definition: kind.name.toLowerCase(), seen: w.seen, defined_by: sheet.definedBy,
      paper_width: r1(sheet.window.w), lies_on: under ? under.number : undefined, live_copy_of: copy ? copy.number : undefined, rescaled_percent: sheet.scaled,
      detail_of: sheet.lenses && sheet.lenses.length ? sheet.lenses.map((l) => (project.sheets.find((s) => s.id === l.on) || {}).number).filter(Boolean) : undefined,
      note: sheet.note || '', said, strokes,
    };
    if (cut) out.cut = Object.assign({ said: cut }, sheet.cut);
    if (pictures.length) out.pictures = pictures;
    if (annotations.length) out.annotations = annotations;
    return out;
  }
  // Something to build from is on it. Prints, their trace and the 3-D view are not.
  const says = (project, s) => V.sheets.isDrawing(s) && !s.page && (
    !!(s.note || '').trim() || project.words.some((w) => w.sheet === s.id) || project.items(s.id).some((it) => !LEFT_OUT(it)));
  const ready = (project) => project.sheets.filter((s) => !s.archived && says(project, s)).sort((a, b) => V.numbers.compare(a.number, b.number));
  const whole = (project) => ({ project: project.name, units: UNITS, sheets: ready(project).map((s) => sheetData(project, s)), model: { parts: project.model.parts } });

  // A reply: { reply, operations: [...] } or the list alone, in a code block or not. Returns { ops, reply, refused }.
  function readReply(model, text) {
    const block = /```(?:json)?\s*([\s\S]*?)```/i.exec(String(text));
    let data;
    try { data = JSON.parse((block ? block[1] : String(text)).trim()); } catch (e) { throw new Error('That is not JSON. Paste the whole reply.'); }
    const list = Array.isArray(data) ? data : data && data.operations;
    if (!Array.isArray(list)) throw new Error('No "operations" list in that reply.');
    const ops = [], refused = [];
    let m = model;
    for (const op of list) try { m = V.applyOp(m, op); ops.push(op); } catch (e) { refused.push(`${(op && op.id) || '?'}: ${e.message}`); }
    return { ops, reply: String((!Array.isArray(data) && data.reply) || ''), refused };
  }
  V.package = { UNITS, sheet: sheetData, ready, whole, says, readReply };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
