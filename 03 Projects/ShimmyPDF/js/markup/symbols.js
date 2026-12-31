/* Grouped symbols (builder A). A symbol is ordinary markups sharing a group, so it prints, saves and can be ungrouped
   and stretched. Sizes are real units when SP.measure gives a scale at the click; without one they come from the clicks
   or a default size on paper. */
(function () {
  'use strict';
  const G = SP.geom, V = SP.viewer, UI = SP.ui, S = SP.store, h = UI.h, M = SP.markup;
  const get = (id) => S.get('mk:' + id);

  // 3'-6 1/2", 3', 36", 900mm, 90 cm, 1.2m, or a bare number (feet, or mm when metric). Returns inches or null.
  M.parseLength = (text, units) => {
    const t = String(text).trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]/g, '"');
    if (!t) return null;
    let m = t.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m)$/);
    if (m) return +m[1] * { mm: 1, cm: 10, m: 1000 }[m[2]] / 25.4 || null;
    const num = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)';
    const value = (s) => (s ? s.trim().split(/\s+/).reduce((sum, p) => { const [a, b] = p.split('/'); return sum + (b ? a / b : +a); }, 0) : 0);
    m = t.match(new RegExp(`^(?:(${num})\\s*')?\\s*-?\\s*(?:(${num})\\s*")?$`));
    if (m && (m[1] || m[2])) return value(m[1]) * 12 + value(m[2]) || null;
    if (/^\d+(\.\d+)?$/.test(t)) return +t * (units === 'metric' ? 1 / 25.4 : 12) || null;
    return null;
  };

  /* Each symbol builds items in its own frame: origin at the first click, x along the second click, y "down".
     len: the length along x (null when the symbol takes one click). fields: [key, label, default imperial, default metric, default points].
     The first field is the length for two-click symbols. */
  const line = (a, b, more) => Object.assign({ type: 'line', pts: [a, b] }, more);
  const box = (x, y, w, ht, more) => Object.assign({ type: 'rect', pts: G.rectPts([x, y], [x + w, y + ht]) }, more);
  const oval = (x, y, rx, ry, more) => Object.assign({ type: 'ellipse', pts: G.rectPts([x - rx, y - ry], [x + rx, y + ry]) }, more);
  const poly = (pts, more) => Object.assign({ type: 'polygon', pts }, more);
  const label = (x, y, text, size, w) => ({ type: 'text', pts: G.rectPts([x - (w || size * 3) / 2, y - size * 0.6 - 4], [x + (w || size * 3) / 2, y + size * 0.6 + 4]), text, style: { stroke: 'none', fill: 'none', size, align: 'center', color: '#1d1d1d' } });
  const INK = { style: { fill: '#1d1d1d' } };
  const door = (hinge, w, dir, side) => {
    const tip = [hinge[0], hinge[1] + side * w], far = [hinge[0] + dir * w, hinge[1]], k = Math.SQRT1_2;
    return [line(hinge, tip, { style: { width: 2 } }), { type: 'arc', pts: [far, [hinge[0] + dir * w * k, hinge[1] + side * w * k], tip], style: { width: 0.7 } }];
  };
  const DEFS = {
    door: { label: 'Single door', two: true, fields: [['w', 'Width', "3'-0\"", '900mm', 36]], build: (v, o) => door([0, 0], v.w, 1, o.flip ? 1 : -1).concat([line([0, -3], [0, 3]), line([v.w, -3], [v.w, 3])]) },
    ddoor: { label: 'Double door', two: true, fields: [['w', 'Width', "6'-0\"", '1800mm', 72]], build: (v, o) => { const s = o.flip ? 1 : -1; return door([0, 0], v.w / 2, 1, s).concat(door([v.w, 0], v.w / 2, -1, s), [line([0, -3], [0, 3]), line([v.w, -3], [v.w, 3])]); } },
    window: { label: 'Window', two: true, fields: [['w', 'Width', "4'-0\"", '1200mm', 48], ['t', 'Wall', '6"', '150mm', 8]], build: (v) => [box(0, -v.t / 2, v.w, v.t, { style: { fill: '#ffffff' } }), line([0, 0], [v.w, 0], { style: { width: 0.7 } })] },
    wall: { label: 'Wall segment', two: true, fields: [['w', 'Length', '', '', 100], ['t', 'Thickness', '6"', '150mm', 8]], build: (v) => [box(0, -v.t / 2, v.w, v.t, { style: { width: 2, fill: '#d9d5c8' } })] },
    stair: { label: 'Stair', two: true, fields: [['run', 'Run', "10'-0\"", '3000mm', 144], ['w', 'Width', "3'-6\"", '1100mm', 48], ['tread', 'Tread', '11"', '280mm', 12]], build: (v) => {
      const n = Math.max(2, Math.min(60, Math.round(v.run / v.tread))), out = [box(0, -v.w / 2, v.run, v.w)];
      for (let i = 1; i < n; i++) out.push(line([v.run * i / n, -v.w / 2], [v.run * i / n, v.w / 2], { style: { width: 0.7 } }));
      out.push(line([v.run * 0.5 / n, 0], [v.run * (1 - 0.5 / n), 0], { data: { ends: { start: 'dot', end: 'arrow' } } }), label(v.run / 2, -v.w / 4, 'UP', 10, 30));
      return out;
    } },
    column: { label: 'Column', fields: [['w', 'Size', "1'-0\"", '300mm', 14]], build: (v) => [box(-v.w / 2, -v.w / 2, v.w, v.w, { style: { fill: '#d9d5c8' } }), line([-v.w / 2, -v.w / 2], [v.w / 2, v.w / 2], { style: { width: 0.7 } }), line([v.w / 2, -v.w / 2], [-v.w / 2, v.w / 2], { style: { width: 0.7 } })] },
    grid: { label: 'Column grid', fields: [['sx', 'Spacing x', "20'-0\"", '6000mm', 90], ['sy', 'Spacing y', "20'-0\"", '6000mm', 90], ['w', 'Column', "1'-0\"", '300mm', 8]], counts: [['nx', 'Across', 3], ['ny', 'Down', 3]], build: (v) => {
      const out = [], W = v.sx * (v.nx - 1), H = v.sy * (v.ny - 1), r = 9, ext = 24, dash = { style: { width: 0.7, dash: [12, 3, 2, 3] } };
      for (let i = 0; i < v.nx; i++) out.push(line([i * v.sx, -ext], [i * v.sx, H + ext], dash), oval(i * v.sx, -ext - r, r, r), label(i * v.sx, -ext - r, String.fromCharCode(65 + i % 26), 9, 18));
      for (let j = 0; j < v.ny; j++) out.push(line([-ext, j * v.sy], [W + ext, j * v.sy], dash), oval(-ext - r, j * v.sy, r, r), label(-ext - r, j * v.sy, String(j + 1), 9, 18));
      for (let i = 0; i < v.nx; i++) for (let j = 0; j < v.ny; j++) out.push(box(i * v.sx - v.w / 2, j * v.sy - v.w / 2, v.w, v.w, INK));
      return out;
    } },
    table: { label: 'Table and chairs', fields: [['w', 'Length', "5'-0\"", '1500mm', 60], ['d', 'Depth', "3'-0\"", '900mm', 36]], build: (v) => {
      const c = v.d * 0.4, out = [box(-v.w / 2, -v.d / 2, v.w, v.d, { style: { fill: '#ffffff' } })];
      [-v.w / 4, v.w / 4].forEach((x) => out.push(box(x - c / 2, -v.d / 2 - c * 1.1, c, c), box(x - c / 2, v.d / 2 + c * 0.1, c, c)));
      return out;
    } },
    toilet: { label: 'Toilet', fields: [['w', 'Width', '20"', '500mm', 20], ['d', 'Depth', '28"', '700mm', 28]], build: (v) => [box(-v.w / 2, 0, v.w, v.d * 0.27, { style: { fill: '#ffffff' } }), oval(0, v.d * 0.64, v.w * 0.38, v.d * 0.36, { style: { fill: '#ffffff' } })] },
    north: { label: 'North arrow', paper: true, fields: [], build: () => [oval(0, 0, 18, 18), poly([[0, -18], [8, 12], [0, 6]], INK), poly([[0, -18], [-8, 12], [0, 6]], { style: { fill: '#ffffff' } }), label(0, -28, 'N', 12, 24)] },
    section: { label: 'Section bubble', paper: true, fields: [], words: [['num', 'Section', '1'], ['sheet', 'Sheet', 'A301']], build: (v) => [poly([[-20, 0], [0, -30], [20, 0]], INK), oval(0, 0, 18, 18, { style: { fill: '#ffffff' } }), line([-18, 0], [18, 0], { style: { width: 1 } }), label(0, -8, v.num, 10, 30), label(0, 8, v.sheet, 8, 34)] },
    detail: { label: 'Detail bubble', paper: true, fields: [], words: [['num', 'Detail', '1'], ['sheet', 'Sheet', 'A501']], build: (v) => [oval(0, 0, 18, 18, { style: { fill: '#ffffff' } }), line([-18, 0], [18, 0], { style: { width: 1 } }), label(0, -8, v.num, 10, 30), label(0, 8, v.sheet, 8, 34)] },
  };
  let kind = 'door', flip = false, first = null;
  const typed = {};   // what the user typed, per symbol and field
  const value = (k, f, fallback) => (typed[k + '.' + f] !== undefined ? typed[k + '.' + f] : fallback);
  const scaleAt = (page, pt) => { const s = SP.measure && SP.measure.at ? SP.measure.at(page, pt) : null; return s && s.perPt > 0 ? s : null; };
  const own = () => SP.pref('symbols') || [];

  // The markups for symbol k from the first point a towards b (b may be null).
  M.buildSymbol = (k, page, a, b) => {
    const scale = scaleAt(page, a), group = SP.uid('g');
    const finish = (items, angle) => {
      const matrix = G.rotate(angle, a);
      return items.map((it) => {
        const m = M.make(it.type, page, it.pts.map((p) => G.apply(matrix, [p[0] + a[0], p[1] + a[1]])), { group, text: it.text || '', data: Object.assign({}, it.data, { symbol: k }) });
        m.style = Object.assign({ stroke: '#1d1d1d', width: 1.2, fill: 'none' }, it.style);
        return m;
      });
    };
    if (k.startsWith('own:')) {
      const sym = own().find((s) => s.name === k.slice(4));
      if (!sym) return [];
      const r = sym.perPt && scale ? sym.perPt / scale.perPt : 1;
      return sym.items.map((it) => Object.assign(M.make(it.type, page, it.pts.map((p) => [a[0] + p[0] * r, a[1] + p[1] * r]), { group, text: it.text, data: Object.assign({}, it.data, { symbol: sym.name }) }), { style: Object.assign({}, it.style) }));
    }
    const def = DEFS[k], v = {};
    const dist = b ? G.dist(a, b) : 0, angle = def.two && dist > 4 / V.zoom() ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
    def.fields.forEach(([f, , imperial, metric, points], i) => {
      const asked = scale ? M.parseLength(value(k, f, scale.units === 'metric' ? metric : imperial), scale.units) : null;
      // The length of a two-click symbol: a size typed by hand wins; otherwise the second click.
      const clicked = def.two && i === 0 && dist > 4 / V.zoom();
      const byHand = typed[k + '.' + f] !== undefined && typed[k + '.' + f] !== '';
      v[f] = clicked && !(scale && byHand) ? dist : asked ? asked / scale.perPt : points;
    });
    (def.counts || []).forEach(([f, , d]) => { v[f] = Math.max(1, Math.min(26, Math.round(+value(k, f, d)) || d)); });
    (def.words || []).forEach(([f, , d]) => { v[f] = value(k, f, d); });
    return finish(def.build(v, { flip }), angle);
  };

  // Saves the selected markups as a symbol on this device, measured from the top left.
  M.saveSymbol = (name) => {
    const list = SP.selection.ids().map(get).filter(Boolean);
    if (!list.length || !name) return false;
    const b = G.bbox(list.flatMap((m) => m.pts)), scale = scaleAt(list[0].page, [b.x, b.y]);
    const items = list.sort((x, y) => (x.z || 0) - (y.z || 0)).map((m) => ({ type: m.type, pts: m.pts.map((p) => [p[0] - b.x, p[1] - b.y]), text: m.text, data: m.data, style: SP.types.style(m) }));
    items.forEach((it) => delete it.style.cls);
    SP.pref('symbols', own().filter((s) => s.name !== name).concat([{ name, perPt: scale ? scale.perPt : null, items }]));
    return true;
  };

  const place = (page, a, b) => {
    const items = M.buildSymbol(kind, page, a, b);
    if (items.length) M.add(items);
  };
  let pressed = null;
  const twoClick = () => !kind.startsWith('own:') && !!DEFS[kind].two;
  const reset = () => { if (first) M.preview(first.page, null); first = null; pressed = null; };
  const ghost = (page, items) => {
    const hud = V.hud(page);
    if (!hud) return;
    hud.textContent = '';
    const g = V.svgEl('g', { class: 'preview', 'pointer-events': 'none' }, hud);
    items.forEach((m) => V.draw(g, SP.types.prims(m).filter((p) => !p.hit)));
  };
  UI.tool({ id: 'symbol', icon: '⌂', label: 'Symbols (doors, windows, walls, stairs…)', key: 'g', cursor: 'crosshair',
    down(e) { pressed = e; },
    move(e) { if (first && e.page === first.page) ghost(e.page, M.buildSymbol(kind, e.page, first.pt, e.pt)); },
    up(e) {
      const s = pressed; pressed = null;
      if (!s) return;
      if (first && first.page === s.page) { const a = first.pt; reset(); place(s.page, a, e.pt); return; }
      reset();
      if (!twoClick()) { place(s.page, s.pt, null); return; }
      if (G.dist(s.pt, e.pt) > 6 / V.zoom()) { place(s.page, s.pt, e.pt); return; }
      first = { page: s.page, pt: s.pt };
      const hud = V.hud(s.page);
      if (hud) { hud.textContent = ''; V.svgEl('circle', { cx: s.pt[0], cy: s.pt[1], r: 4 / V.zoom(), fill: '#1f5f8b' }, hud); }
      M.refreshOptions();
    },
    cancel() { pressed = null; },
    stop: reset,
    key_(ev) {
      if (ev.key === 'Escape' && first) { reset(); return true; }
      if (ev.key === 'Enter' && first) { const a = first; reset(); place(a.page, a.pt, null); return true; }
      if (ev.key.toLowerCase() === 'f' && !ev.ctrlKey && !ev.metaKey) { flip = !flip; M.refreshOptions(); return true; }
      return false;
    },
  });

  M.options('symbol', (el) => {
    if (kind.startsWith('own:') && !own().some((s) => 'own:' + s.name === kind)) kind = 'door';
    const pick = h('select', { id: 'symPick', 'aria-label': 'Symbol' },
      Object.entries(DEFS).map(([k, d]) => h('option', { value: k, selected: k === kind }, d.label)),
      own().map((s) => h('option', { value: 'own:' + s.name, selected: 'own:' + s.name === kind }, 'Mine: ' + s.name)));
    pick.addEventListener('change', () => { kind = pick.value; reset(); M.refreshOptions(); });
    el.append(pick);
    const def = DEFS[kind], page = V.current(), p = page && S.get('page:' + page);
    const scale = p ? scaleAt(page, [p.w / 2, p.h / 2]) : null;
    const field = (f, text, d, more) => {
      const input = h('input', Object.assign({ 'data-sym': f, size: 7 }, more));
      input.value = value(kind, f, d);
      input.addEventListener('input', () => { typed[kind + '.' + f] = input.value; });
      el.append(h('label', null, text + ' ', input));
    };
    if (def) {
      if (scale) def.fields.forEach(([f, text, imperial, metric]) => field(f, text, scale.units === 'metric' ? metric : imperial, { placeholder: 'by click' }));
      (def.counts || []).forEach(([f, text, d]) => field(f, text, d, { type: 'number', min: 1, max: 26, style: 'width:56px' }));
      (def.words || []).forEach(([f, text, d]) => field(f, text, d));
      if (kind === 'door' || kind === 'ddoor') {
        const box2 = h('input', { type: 'checkbox', id: 'symFlip', checked: flip });
        box2.addEventListener('change', () => { flip = box2.checked; });
        el.append(h('label', null, box2, ' flip swing (F)'));
      }
      const note = def.paper ? 'Drawn at paper size.' : scale ? (scale.checked ? 'Real size from the page scale.' : 'Real size from the page scale (unchecked).') : 'No scale on this page: size comes from your clicks, or a default.';
      el.append(h('span', { id: 'symNote' }, (def.two ? 'Click the start, then the direction. ' : 'One click. ') + note));
    } else el.append(h('span', null, 'One click places the top left.'), h('button', { type: 'button', id: 'symForget', onclick: () => { SP.pref('symbols', own().filter((s) => 'own:' + s.name !== kind)); kind = 'door'; M.refreshOptions(); } }, 'Forget it'));
    el.append(h('button', { type: 'button', id: 'symSave', onclick: () => UI.run('edit.saveSymbol') }, 'Save selection as symbol'));
  });
  SP.on('page', () => { const t = V.tool(); if (t && t.id === 'symbol' && !first && !document.querySelector('#toolOpts :focus')) M.refreshOptions(); });

  UI.command({ id: 'edit.saveSymbol', label: 'Save selection as symbol…', menu: 'Edit', run: () => {
    if (!SP.selection.ids().length) { UI.toast('Select some markups first.'); return; }
    UI.dialog('Save selection as symbol', (body, close) => {
      const name = h('input', { id: 'symName', maxlength: 40, placeholder: 'symbol name' });
      const save = () => { if (M.saveSymbol(name.value.trim())) { kind = 'own:' + name.value.trim(); close(); M.refreshOptions(); UI.toast('Saved on this device. Symbols tool: G.'); } else UI.toast('Give it a name.'); };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
      body.append(h('p', null, 'Kept on this device, not in the file.'), name, ' ', h('button', { type: 'button', id: 'symDo', onclick: save }, 'Save'));
    });
  } });
})();
