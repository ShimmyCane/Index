/* Drawing on Vellum: a sheet as a DXF file, for AutoCAD, Rhino, SketchUp, LibreCAD and the like. In inches, full size, with
   y up. Lines, polylines, circles, arcs and words are real ones; dimensions are lines and words; a hatch is its lines, on a
   layer of its own. A layer is named as in the AIA list.

   V.dxf.write({ sheets: [{ sheet, items, shapes, bubbles }], version: '2000' | '12' }) -> { text, left }
     shapes: the model's outlines (V.views.shapes); bubbles: [{ u, v, rx, ry, text }]; left: how many pictures were left out.
   Version 12 is for old programs: it has no line weights. Pure (tests/test_dxf.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./items.js'); require('./geometry.js'); require('./drafting.js'); require('./hidden.js'); }
  const I = V.items, G = V.geo, DEG = 180 / Math.PI;
  const n = (v) => { const s = (Math.round(v * 1e6) / 1e6 + 0).toString(); return /[.e]/.test(s) ? s : `${s}.0`; };

  // ---------- colours by number, and line weights in hundredths of a millimetre --------------------------------
  const NAMED = { black: 7, red: 1, blue: 5, green: 94, orange: 30, purple: 194, magenta: 6, grey: 8, pencil: 14 };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const FIRST = [[1, [255, 0, 0]], [2, [255, 255, 0]], [3, [0, 255, 0]], [4, [0, 255, 255]], [5, [0, 0, 255]], [6, [255, 0, 255]], [7, [0, 0, 0]], [8, [128, 128, 128]],
    [9, [192, 192, 192]]];
  const TABLE = FIRST.concat(Array.from({ length: 120 }, (_, k) => {
    const hue = Math.floor(k / 5) * 15, value = [1, 0.65, 0.5, 0.3, 0.15][k % 5];      // 10 to 248, by even numbers
    return [10 + k * 2, [5, 3, 1].map((c) => { const q = (c + hue / 60) % 6; return 255 * value * (1 - Math.max(0, Math.min(q, 4 - q, 1))); })];
  }));
  function aci(color) {
    if (NAMED[color]) return NAMED[color];
    if (!/^#[0-9a-f]{6}$/i.test(color || '')) return 7;
    const c = rgb(color), far = (q) => q[1].reduce((s, v, i) => s + (v - c[i]) ** 2, 0);
    return TABLE.reduce((a, b) => (far(b) < far(a) ? b : a))[0];
  }
  const WIDTHS = [5, 9, 13, 18, 25, 30, 35, 40, 50, 60, 70, 80, 100, 120, 140, 200];
  const weight = (it, width) => { const w = 25 * (I.WEIGHTS[it.weight] || 1) * (width || 1); return WIDTHS.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)); };
  const LAYERS = { 'A-DETL': 7, 'A-DETL-PATT': 8, 'A-ANNO-TEXT': 7, 'A-ANNO-DIMS': 7, 'A-ANNO-SYMB': 7, 'A-ANNO-NPLT': 30, 'V-SKETCH': 14, 'A-MODL-OTLN': 8, 'A-MODL-MCUT': 7,
    'G-ANNO-NPLT': 9 };
  const PLAIN = { '–': '-', '—': '-', '−': '-', '“': '"', '”': '"', '″': '"', '‘': "'", '’': "'", '′': "'", '×': 'x', '…': '...', '½': '1/2', '¼': '1/4', '¾': '3/4', '°': '%%d',
    '±': '%%p', '⌀': '%%c', 'Ø': '%%c', 'ø': '%%c' };
  const coded = (c) => { const n0 = c.codePointAt(0); return n0 < 32 ? ' ' : n0 < 127 ? c : n0 > 0xffff ? '?' : `\\U+${n0.toString(16).toUpperCase().padStart(4, '0')}`; };
  const said = (text) => Array.from(String(text).replace(/(\d)(?=[½¼¾])/g, '$1 ')).map((c) => PLAIN[c] || coded(c)).join('');

  // ---------- the pen: things to draw become entities --------------------------------------------------------------
  // Each line of some words: where, what, how it is set, and its turn.
  function words(q, use) {
    const how = { middle: 1, end: 2 }[q.align] || 0, a = q.angle || 0;
    String(q.text).split('\n').forEach((line, i) => {
      const d = i * q.h * V.annotate.LINE;
      if (line.trim()) use([q.at[0] - Math.sin(a) * d, q.at[1] + Math.cos(a) * d], line, how, -a * DEG);
    });
  }
  // What a kind with no entity of its own is made of.
  function prims(w, it, color) {
    for (const q of I.prims(it, 0)) {
      const o = { color: q.color ? aci(q.color) : color, weight: weight(it, q.width), dash: q.dash || null };
      if (q.k === 'text') w.text(q, o);
      else if (q.k === 'dot') w.dot(q.c, o);
      else if (q.k === 'arc') { if (Math.abs(q.to - q.from) >= G.TAU - 1e-6) w.circle(q.c, q.r, o); else w.arc(q.c, q.r, Math.min(q.from, q.to), Math.max(q.from, q.to), o); }
      else {
        if (q.fill && typeof q.fill !== 'string') w.fill(q.pts, q.tone === undefined ? o : Object.assign(o, { color: q.tone < 0.3 ? 9 : q.tone < 0.7 ? 8 : color }));
        if (q.stroke !== false && !(q.fill && q.pts.length < 5)) w.poly(q.pts, !!q.closed, o);
      }
    }
  }
  function pen(new_) {
    const out = [], layers = new Set(['0']), dashes = new Map(), box = [Infinity, Infinity, -Infinity, -Infinity];
    let next = 0x100, at = null;                     // at: { it, layer, color, weight, dash }
    const hand = () => (next++).toString(16).toUpperCase();
    const p3 = (p, c) => { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], -p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], -p[1]);
      return [c, n(p[0]), c + 10, n(-p[1]), c + 20, '0.0']; };
    const p2 = (p) => p3(p, 10).slice(0, 4);
    function dashName(d) {
      const key = d.map(n).join('_');
      if (!dashes.has(key)) dashes.set(key, { name: `VELLUM_${dashes.size + 1}`, d });
      return dashes.get(key).name;
    }
    function add(kind, sub, body, o) {
      const a = Object.assign({}, at, o);
      layers.add(a.layer);
      out.push(0, kind); if (new_) out.push(5, hand(), 330, '1F', 100, 'AcDbEntity');
      out.push(8, a.layer); if (a.dash) out.push(6, dashName(a.dash)); if (a.color) out.push(62, a.color);
      if (new_) { if (a.weight) out.push(370, a.weight); out.push(100, sub); }
      out.push(...body);
    }
    const w = {
      line: (a, b, o) => add('LINE', 'AcDbLine', p3(a, 10).concat(p3(b, 11)), o),
      circle: (c, r, o) => { p3([c[0] - r, c[1] - r], 10); add('CIRCLE', 'AcDbCircle', p3([c[0] + r, c[1] + r], 10) && p3(c, 10).concat(40, n(r)), o); },
      arc(c, r, from, to, o) {                       // turned over, it runs the other way
        const deg = (a) => n((((-a * DEG) % 360) + 360) % 360);
        add('ARC', 'AcDbCircle', p3(c, 10).concat(40, n(r), new_ ? [100, 'AcDbArc'] : [], 50, deg(to), 51, deg(from)), o);
      },
      poly(pts, closed, o) {
        if (pts.length < 2) return;
        if (pts.length === 2) { w.line(pts[0], pts[1], o); return; }
        if (new_) { add('LWPOLYLINE', 'AcDbPolyline', [90, pts.length, 70, closed ? 1 : 0].concat(...pts.map(p2)), o); return; }
        const { layer } = Object.assign({}, at, o);
        add('POLYLINE', '', [66, 1, 10, '0.0', 20, '0.0', 30, '0.0', 70, closed ? 1 : 0], o);
        for (const p of pts) out.push(0, 'VERTEX', 8, layer, ...p3(p, 10));
        out.push(0, 'SEQEND', 8, layer);
      },
      dot: (c, o) => add('POINT', 'AcDbPoint', p3(c, 10), o),
      fill(pts, o) {
        if (pts.length <= 4 && pts.length > 2) { const q = pts.length === 3 ? [pts[0], pts[1], pts[2], pts[2]] : [pts[0], pts[1], pts[3], pts[2]];
          add('SOLID', 'AcDbTrace', q.flatMap((p, i) => p3(p, 10 + i)), o); return; }
        if (!new_) { w.poly(pts, true, o); return; }
        add('HATCH', 'AcDbHatch', [10, '0.0', 20, '0.0', 30, '0.0', 210, '0.0', 220, '0.0', 230, '1.0', 2, 'SOLID', 70, 1, 71, 0, 91, 1, 92, 2, 72, 0, 73, 1, 93,
          pts.length].concat(...pts.map(p2), [97, 0, 75, 0, 76, 1, 98, 0]), o);
      },
    };
    w.text = (q, o) => words(q, (at2, line, how, turn) => add('TEXT', 'AcDbText',
      p3(at2, 10).concat(40, n(q.h), 1, said(line), 50, n(turn), 7, 'VELLUM', how ? [72, how].concat(p3(at2, 11)) : [],
      new_ ? [100, 'AcDbText'] : []), Object.assign({ weight: 0, dash: null }, o)));
    w.prims = w.words = w.dim = w.hatch = (it) => prims(w, it, at.color);
    // One item. prefix: before the layer, when several sheets share a file.
    function item(it, prefix) {
      at = { layer: prefix + I.layerOf(it).replace(/[^\w$-]/g, '_'), color: aci(it.color || (it.kind === 'ink' ? { red: 'pencil' }[it.pen] || 'black' : 'black')),
        weight: weight(it), dash: it.dash || null };
      const { dxf } = I.of(it);
      if (dxf) dxf(it, w); else w.prims(it);
    }
    const on = (layer, o) => { at = Object.assign({ layer, color: 7, weight: 25, dash: null }, o); };
    return { w, item, on, out, layers, dashes, box, hand, next: () => next };
  }

  // ---------- the parts of the file round the entities ------------------------------------------------------------------
  function tables(k, new_) {
    const out = [0, 'SECTION', 2, 'TABLES'], [x0, y0, x1, y1] = k.box[0] === Infinity ? [0, 0, 10, 10] : k.box;
    const H = (id, sub) => (new_ ? [5, id, 330, sub[1], 100, 'AcDbSymbolTableRecord', 100, sub[0]] : []);
    const table = (name, id, rows) => { out.push(0, 'TABLE', 2, name); if (new_) out.push(5, id, 330, 0, 100, 'AcDbSymbolTable'); out.push(70, rows.length);
      if (new_ && name === 'DIMSTYLE') out.push(100, 'AcDbDimStyleTable'); rows.forEach((r) => out.push(0, ...r)); out.push(0, 'ENDTAB'); };
    table('VPORT', '8', [['VPORT', ...H('29', ['AcDbViewportTableRecord', '8']), 2, '*ACTIVE', 70, 0, 10, '0.0', 20, '0.0', 11, '1.0', 21, '1.0', 12, n((x0 + x1) / 2), 22,
      n((y0 + y1) / 2), 13, '0.0', 23, '0.0', 14, '1.0', 24, '1.0', 15, '1.0', 25, '1.0',
      16, '0.0', 26, '0.0', 36, '1.0', 17, '0.0', 27, '0.0', 37, '0.0', 40, n(Math.max(y1 - y0, (x1 - x0) / 1.6, 1) * 1.1), 41, '1.6', 42, '50.0', 43, '0.0', 44, '0.0', 50,
        '0.0', 51, '0.0', 71, 0, 72, 100, 73, 1, 74, 3, 75, 0, 76, 0, 77, 0, 78, 0]]);
    const type = (id, name, words, d) => ['LTYPE', ...H(id, ['AcDbLinetypeTableRecord', '5']), 2, name, 70, 0, 3, words, 72, 65, 73, d.length, 40,
      n(d.reduce((s, v) => s + v, 0)), ...d.flatMap((v, i) => [49, n(i % 2 ? -v : v)].concat(new_ ? [74, 0] : []))];
    table('LTYPE', '5', (new_ ? [type('14', 'ByBlock', '', []), type('15', 'ByLayer', '', [])] : []).concat([type('16', 'CONTINUOUS', 'Solid line', [])],
      [...k.dashes.values()].map((q) => type(k.hand(), q.name, 'Dashes from Drawing on Vellum', q.d))));
    const color = (l) => LAYERS[Object.keys(LAYERS).filter((name) => l.endsWith(name)).sort((a, b) => b.length - a.length)[0]] || 7;
    table('LAYER', '2', [...k.layers].map((l) => ['LAYER', ...H(l === '0' ? '10' : k.hand(), ['AcDbLayerTableRecord', '2']), 2, l, 70, 0, 62, color(l), 6,
      'CONTINUOUS'].concat(new_ ? [370, -3, 390, 'F'] : [])));
    const style = (id, name) => ['STYLE', ...H(id, ['AcDbTextStyleTableRecord', '3']), 2, name, 70, 0, 40, '0.0', 41, '1.0', 50, '0.0', 71, 0, 42, '1.0', 3, 'arial.ttf', 4, ''];
    table('STYLE', '3', [style('11', 'STANDARD'), style('12', 'VELLUM')]);
    table('VIEW', '6', []); table('UCS', '7', []);
    table('APPID', '9', [['APPID', ...H('13', ['AcDbRegAppTableRecord', '9']), 2, 'ACAD', 70, 0]]);
    table('DIMSTYLE', 'A', [['DIMSTYLE'].concat(new_ ? [105, '27', 330, 'A', 100, 'AcDbSymbolTableRecord', 100, 'AcDbDimStyleTableRecord'] : [], [2, 'STANDARD', 70, 0])]);
    if (new_) table('BLOCK_RECORD', '1', [['BLOCK_RECORD', ...H('1F', ['AcDbBlockTableRecord', '1']), 2, '*Model_Space', 340, '22'],
      ['BLOCK_RECORD', ...H('1B', ['AcDbBlockTableRecord', '1']), 2, '*Paper_Space', 340, '1E']]);
    return out.concat(0, 'ENDSEC');
  }
  function blocks(new_) {
    if (!new_) return [];
    const one = (name, a, b, owner, paper) => [0, 'BLOCK', 5, a, 330, owner, 100, 'AcDbEntity', ...(paper ? [67, 1] : []), 8, '0', 100, 'AcDbBlockBegin', 2, name, 70, 0, 10,
      '0.0', 20, '0.0', 30, '0.0', 3, name, 1, '',
      0, 'ENDBLK', 5, b, 330, owner, 100, 'AcDbEntity', ...(paper ? [67, 1] : []), 8, '0', 100, 'AcDbBlockEnd'];
    return [0, 'SECTION', 2, 'BLOCKS', ...one('*Model_Space', '20', '21', '1F', false), ...one('*Paper_Space', '1C', '1D', '1B', true), 0, 'ENDSEC'];
  }
  function objects(new_, box) {
    if (!new_) return [];
    const dict = (id, owner, list) => [0, 'DICTIONARY', 5, id, 330, owner, 100, 'AcDbDictionary', 281, 1, ...list.flatMap(([name, to]) => [3, name, 350, to])],
      b = box[0] === Infinity ? [0, 0, 10, 10] : box;
    const layout = (id, name, order, record) => [0, 'LAYOUT', 5, id, 330, '1A', 100, 'AcDbPlotSettings', 1, '', 2, 'none_device', 4, '', 6, '', 40, '0.0', 41, '0.0', 42, '0.0',
      43, '0.0', 44, '0.0', 45, '0.0', 46, '0.0', 47, '0.0', 48, '0.0', 49, '0.0', 140, '0.0', 141, '0.0', 142, '1.0', 143, '1.0',
      70, order ? 688 : 1712, 72, 0, 73, 0, 74, 5, 7, '', 75, 16, 147, '1.0', 148, '0.0', 149, '0.0', 100, 'AcDbLayout', 1, name, 70, 1, 71, order, 10, '0.0', 20, '0.0', 11,
        '12.0', 21, '9.0', 12, '0.0', 22, '0.0', 32, '0.0', 14, n(b[0]), 24, n(b[1]), 34, '0.0', 15, n(b[2]), 25, n(b[3]), 35, '0.0', 146, '0.0',
      13, '0.0', 23, '0.0', 33, '0.0', 16, '1.0', 26, '0.0', 36, '0.0', 17, '0.0', 27, '1.0', 37, '0.0', 76, 0, 330, record];
    return [0, 'SECTION', 2, 'OBJECTS', ...dict('C', 0, [['ACAD_GROUP', 'D'], ['ACAD_LAYOUT', '1A'], ['ACAD_PLOTSTYLENAME', 'E']]), ...dict('D', 'C', []),
      ...dict('1A', 'C', [['Model', '22'], ['Layout1', '1E']]), ...layout('22', 'Model', 0, '1F'), ...layout('1E', 'Layout1', 1, '1B'),
      0, 'ACDBDICTIONARYWDFLT', 5, 'E', 330, 'C', 100, 'AcDbDictionary', 281, 1, 3, 'Normal', 350, 'F', 100, 'AcDbDictionaryWithDefault', 340, 'F', 0, 'ACDBPLACEHOLDER', 5, 'F',
        330, 'E', 0, 'ENDSEC'];
  }

  function sheetInto(k, q, prefix) {
    const shapes = q.shapes || [];
    k.on(`${prefix}A-MODL-OTLN`, { color: 8, weight: 18 });
    for (const run of V.hidden.lines(shapes)) { const shut = run.length > 3 && run[0] === run[run.length - 1]; k.w.poly(shut ? run.slice(0, -1) : run, shut); }
    k.on(`${prefix}A-MODL-MCUT`, { weight: 50 });
    for (const s of shapes) if (s.face && s.face.length > 2) k.w.poly(s.face, true);
    let left = 0;
    for (const it of q.items) if (it.kind === 'picture') left++; else if (!it.back) k.item(it, prefix);
    for (const b of q.bubbles || []) {
      k.on(`${prefix}A-ANNO-SYMB`);
      if (Math.abs(b.rx - b.ry) < 1e-3) k.w.circle([b.u, b.v], b.rx);
      else k.w.poly(Array.from({ length: 72 }, (_, i) => [b.u + b.rx * Math.cos(i * Math.PI / 36), b.v + b.ry * Math.sin(i * Math.PI / 36)]), true);
      if (b.text) k.w.text({ at: [b.u + b.rx * 0.8, b.v - b.ry * 0.8], text: b.text, h: Math.max(b.rx, b.ry) * 0.12, align: 'start' });
    }
    return left;
  }
  function write(o) {
    const new_ = o.version !== '12', k = pen(new_), many = o.sheets.length > 1;
    let left = 0;
    o.sheets.forEach((q, i) => { left += sheetInto(k, q, many ? `${String(q.sheet.number || i + 1).replace(/[^\w-]/g, '-')}_` : ''); });
    const mid = tables(k, new_), b = k.box[0] === Infinity ? [0, 0, 10, 10] : k.box;
    const head = [0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, new_ ? 'AC1015' : 'AC1009',
      ...(new_ ? [9, '$HANDSEED', 5, (k.next() + 16).toString(16).toUpperCase(), 9, '$DWGCODEPAGE', 3, 'ANSI_1252', 9, '$INSUNITS', 70, 1, 9, '$MEASUREMENT', 70, 0, 9,
      '$LWDISPLAY', 290, 1] : []),
      9, '$LUNITS', 70, 4, 9, '$LUPREC', 70, 4, 9, '$LTSCALE', 40, '1.0', 9, '$EXTMIN', 10, n(b[0]), 20, n(b[1]), 30, '0.0', 9, '$EXTMAX', 10, n(b[2]), 20, n(b[3]), 30, '0.0',
        0, 'ENDSEC'];
    const all = [...head, ...(new_ ? [0, 'SECTION', 2, 'CLASSES', 0, 'ENDSEC'] : []), ...mid, ...blocks(new_), 0, 'SECTION', 2, 'ENTITIES'].concat(k.out, [0, 'ENDSEC'],
      objects(new_, k.box), [0, 'EOF']);
    const lines = [];
    for (let i = 0; i < all.length; i += 2) lines.push(String(all[i]).padStart(3), String(all[i + 1]));
    return { text: `${lines.join('\r\n')}\r\n`, left };
  }
  V.dxf = { write, aci };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
