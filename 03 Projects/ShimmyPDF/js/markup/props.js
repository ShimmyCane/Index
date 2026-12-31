/* Property panel, named style classes (CSS-like) and the count totals panel (builder A). */
(function () {
  'use strict';
  const S = SP.store, V = SP.viewer, UI = SP.ui, h = UI.h, M = SP.markup;
  const get = (id) => S.get('mk:' + id);
  const selected = () => SP.selection.ids().map(get).filter(Boolean);
  const r2 = (v) => Math.round(v * 100) / 100;

  /* ---------- CSS-like class text ---------- */
  const NAMES = { stroke: 'stroke', fill: 'fill', width: 'width', 'stroke-width': 'width', dash: 'dash', 'stroke-dasharray': 'dash', opacity: 'opacity', size: 'size', 'font-size': 'size', color: 'color' };
  const goodColor = (v) => v === 'none' || CSS.supports('color', v);
  // Returns { style, bad:[lines it could not read] }.
  M.parseCss = (text) => {
    const style = {}, bad = [];
    String(text).replace(/[{}]/g, '').split(/[;\n]/).map((l) => l.trim()).filter(Boolean).forEach((line) => {
      const at = line.indexOf(':'), key = NAMES[line.slice(0, at).trim().toLowerCase()], value = line.slice(at + 1).trim();
      if (at < 0 || !key || !value) { bad.push(line); return; }
      if (key === 'stroke' || key === 'fill' || key === 'color') { if (goodColor(value)) style[key] = value; else bad.push(line); return; }
      if (key === 'dash') {
        if (value === 'none' || value === 'solid') { style.dash = null; return; }
        const list = value.split(/[\s,]+/).map((x) => parseFloat(x));
        if (list.every((x) => x >= 0) && list.some((x) => x > 0)) style.dash = list; else bad.push(line);
        return;
      }
      const n = parseFloat(value);
      if (n >= 0 && (key !== 'opacity' || n <= 1) && (key !== 'size' || n > 0)) style[key] = n; else bad.push(line);
    });
    return { style, bad };
  };
  M.toCss = (style) => Object.entries(style || {}).filter(([k]) => k !== 'cls' && NAMES[k]).map(([k, v]) => `${k}: ${k === 'dash' ? (v ? v.join(' ') : 'none') : v};`).join('\n');
  M.classes = () => S.get('meta:classes') || {};
  M.saveClass = (name, css) => {
    const { style, bad } = M.parseCss(css);
    S.tx((t) => t.put('meta:classes', Object.assign({}, M.classes(), { [name]: style })));
    return bad;
  };
  M.deleteClass = (name) => S.tx((t) => { const all = Object.assign({}, M.classes()); delete all[name]; t.put('meta:classes', all); });
  // Gives the selection a class: its own values for the keys the class sets are dropped, so the class shows.
  M.applyClass = (name) => {
    const cls = M.classes()[name] || {};
    M.update(selected().map((m) => {
      const style = Object.assign({}, m.style);
      Object.keys(cls).forEach((k) => delete style[k]);
      if (name) style.cls = name; else delete style.cls;
      return Object.assign({}, m, { style });
    }));
  };
  const setStyle = (key, value) => M.update(selected().map((m) => Object.assign({}, m, { style: Object.assign({}, m.style, { [key]: value }) })));
  const setField = (key, value) => M.update(selected().map((m) => Object.assign({}, m, { [key]: value })));

  /* ---------- panel ---------- */
  let body = null, timer = null, editing = '';
  const draw = () => { clearTimeout(timer); timer = setTimeout(render, 0); };
  const row = (label, ...kids) => h('label', { class: 'prow' }, h('span', null, label), ...kids);
  const input = (name, type, value, change, more) => {
    const el = h('input', Object.assign({ type, 'data-f': name, 'aria-label': name }, more));
    el.value = value;
    el.addEventListener('change', () => change(el.value, el));
    return el;
  };
  const select = (name, options, value, change) => {
    const el = h('select', { 'data-f': name, 'aria-label': name }, options.map(([v, label]) => h('option', { value: v }, label)));
    el.value = value;
    el.addEventListener('change', () => change(el.value));
    return el;
  };
  const hex = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000000'; x.fillStyle = c; return /^#[0-9a-f]{6}$/i.test(x.fillStyle) ? x.fillStyle : '#000000'; };
  const colorRow = (label, key, value, noneAllowed) => {
    const none = !value || value === 'none';
    const pick = input(key, 'color', none ? '#ffffff' : hex(value), (v) => setStyle(key, v));
    if (!noneAllowed) return row(label, pick);
    const off = h('input', { type: 'checkbox', 'data-f': key + 'None', 'aria-label': 'no ' + label.toLowerCase() });
    off.checked = none;
    off.addEventListener('change', () => setStyle(key, off.checked ? 'none' : pick.value === '#ffffff' && key === 'stroke' ? '#c02626' : pick.value));
    return row(label, pick, h('span', { class: 'pnone' }, off, ' none'));
  };
  const DASHES = [['', 'solid'], ['6 3', 'dashed'], ['1 3', 'dotted'], ['12 3 2 3', 'centre line']];
  function geometry(list) {
    const one = list.length === 1 ? list[0] : null;
    let g;
    if (one) g = M.geometry(one);
    else { g = SP.geom.bbox(list.flatMap((m) => m.pts)); g.angle = 0; }
    const change = (key) => (text) => {
      const v = parseFloat(text);
      if (!isFinite(v)) { draw(); return; }
      if (one) { M.update([M.setGeometry(one, key, v)]); return; }
      const now = selected(), b = SP.geom.bbox(now.flatMap((m) => m.pts));
      let matrix = null, turn = 0;
      if (key === 'x') matrix = SP.geom.move(v - b.x, 0);
      else if (key === 'y') matrix = SP.geom.move(0, v - b.y);
      else if (key === 'angle') { turn = v; matrix = SP.geom.rotate(v * Math.PI / 180, [b.x + b.w / 2, b.y + b.h / 2]); }
      else if (v > 0 && b[key] > 0) matrix = SP.geom.scale(key === 'w' ? v / b.w : 1, key === 'h' ? v / b.h : 1, [b.x, b.y]);
      if (matrix) M.update(now.map((m) => M.transform(m, matrix, turn)));
    };
    const field = (key, label) => h('label', null, h('span', null, label), input('g' + key, 'number', r2(g[key]), change(key), { step: key === 'angle' ? 5 : 1, disabled: (key === 'w' || key === 'h') && g[key] < 0.001 }));
    const out = [h('div', { class: 'pgrid' }, field('x', 'x'), field('y', 'y'), field('w', 'w'), field('h', 'h'), field('angle', one ? 'angle °' : 'turn °'))];
    const page = list[0].page, scale = SP.measure && SP.measure.at && SP.measure.at(page, list[0].pts[0]);
    out.push(h('p', { class: 'pnote' }, 'Page points (72 = 1 inch of paper).' + (scale && SP.measure.format ? ` At scale: ${SP.measure.format(g.w * scale.perPt, scale.units)} × ${SP.measure.format(g.h * scale.perPt, scale.units)}${scale.checked ? '' : ' (scale unchecked)'}.` : '')));
    return out;
  }
  function styleFields(list) {
    const m = list[0], s = SP.types.style(m), out = [];
    out.push(colorRow('Stroke', 'stroke', s.stroke, true), colorRow('Fill', 'fill', s.fill, true));
    out.push(row('Width', input('width', 'number', s.width, (v) => { if (+v >= 0) setStyle('width', +v); }, { min: 0, step: 0.5 })));
    const dash = s.dash ? s.dash.join(' ') : '';
    const dashes = DASHES.some(([v]) => v === dash) ? DASHES : DASHES.concat([[dash, dash]]);
    out.push(row('Dash', select('dash', dashes, dash, (v) => setStyle('dash', v ? v.split(' ').map(Number) : null)),
      input('dashText', 'text', dash, (v) => { const list2 = v.trim().split(/[\s,]+/).map(Number).filter((x) => x >= 0); setStyle('dash', list2.some((x) => x > 0) ? list2 : null); }, { size: 6, placeholder: '6 3' })));
    out.push(row('Opacity', input('opacity', 'number', s.opacity, (v) => setStyle('opacity', Math.max(0, Math.min(1, +v))), { min: 0, max: 1, step: 0.05 })));
    out.push(row('Text size', input('size', 'number', s.size, (v) => { if (+v > 0) setStyle('size', +v); }, { min: 4, step: 1 })));
    out.push(colorRow('Text colour', 'color', s.color, false));
    if (list.every((x) => ['line', 'polyline', 'arc'].includes(x.type))) {
      const ends = (m.data || {}).ends || {};
      const kinds = [['none', 'none'], ['arrow', 'arrow'], ['dot', 'dot'], ['tick', 'tick']];
      ['start', 'end'].forEach((end) => out.push(row(end === 'start' ? 'Start' : 'End', select('end-' + end, kinds, ends[end] || 'none', (v) => M.update(selected().map((x) => Object.assign({}, x, { data: Object.assign({}, x.data, { ends: Object.assign({}, x.data.ends, { [end]: v }) }) })))))));
    }
    return out;
  }
  function classBox(list) {
    const all = M.classes(), names = Object.keys(all);
    const current = list.length ? (list[0].style || {}).cls || '' : M.newClass;
    const out = [h('h4', null, 'Style class')];
    out.push(row(list.length ? 'Class' : 'For new', select('cls', [['', '(none)'], ...names.map((n) => [n, n])], names.includes(current) ? current : '', (v) => {
      editing = v;
      if (list.length) M.applyClass(v); else { M.newClass = v; draw(); }
    })));
    const shown = names.includes(editing) ? editing : names.includes(current) ? current : '';
    const name = h('input', { 'data-f': 'clsName', 'aria-label': 'class name', placeholder: 'class name', maxlength: 40 });
    name.value = shown;
    const css = h('textarea', { 'data-f': 'clsCss', 'aria-label': 'class rules', rows: 5, spellcheck: 'false', placeholder: 'stroke: #c00; width: 2; dash: 6 3; fill: none;' });
    css.value = shown ? M.toCss(all[shown]) : '';
    const note = h('p', { class: 'pnote', id: 'clsNote' });
    out.push(name, css, h('div', { class: 'pbtns' },
      h('button', { type: 'button', 'data-f': 'clsSave', onclick: () => {
        const n = name.value.trim();
        if (!n) { note.textContent = 'Name the class first.'; return; }
        const bad = M.saveClass(n, css.value);
        editing = n;
        if (bad.length) UI.toast('Not understood: ' + bad.join('; '));
      } }, 'Save class'),
      list.length ? h('button', { type: 'button', 'data-f': 'clsFrom', title: 'Copy the look of the selected markup into the rules box', onclick: () => { const s = SP.types.style(list[0]); css.value = M.toCss({ stroke: s.stroke, fill: s.fill, width: s.width, dash: s.dash, opacity: s.opacity, size: s.size, color: s.color }); } }, 'Read selection') : null,
      shown ? h('button', { type: 'button', 'data-f': 'clsDelete', onclick: () => { editing = ''; if (M.newClass === shown) M.newClass = ''; M.deleteClass(shown); } }, 'Delete') : null), note);
    return out;
  }
  function render() {
    if (!body) return;
    const active = body.contains(document.activeElement) ? document.activeElement.getAttribute('data-f') : null;
    const list = selected();
    body.textContent = '';
    if (!list.length) {
      body.append(h('p', { class: 'pnote' }, 'Nothing selected. Pick a markup with Select (V).'), ...classBox(list));
    } else {
      const m = list[0], type = SP.types.get(m.type);
      body.append(h('div', { id: 'propTitle' }, h('strong', null, list.length === 1 ? (type ? type.label : m.type) : `${list.length} markups`)));
      if (list.length === 1) body.append(h('p', { class: 'pnote' }, `${m.author}, ${new Date(m.at).toLocaleString()}${m.group ? ', grouped' : ''}`));
      if (m.type === 'signature') body.append(h('p', { class: 'pnote' }, 'A drawing of a signature. Not secure.'));
      body.append(h('h4', null, 'Geometry'), ...geometry(list));
      body.append(h('h4', null, 'Look'), ...styleFields(list));
      if (list.length === 1 && ['text', 'callout', 'stamp'].includes(m.type)) {
        const text = h('textarea', { 'data-f': 'text', 'aria-label': 'text', rows: 3 });
        text.value = m.text;
        text.addEventListener('change', () => setField('text', text.value));
        body.append(h('h4', null, 'Text'), text);
        if (m.type !== 'stamp') body.append(h('div', { class: 'pbtns' },
          h('button', { type: 'button', 'data-f': 'addLeader', onclick: () => {
            const now = get(m.id), b = SP.geom.bbox(now.pts.slice(0, 4)), n = now.pts.length - 4;
            M.update([Object.assign({}, now, { type: 'callout', pts: now.pts.concat([[b.x - 40, b.y + b.h + 30 + n * 16]]) })]);
          } }, 'Add leader'),
          m.pts.length > 4 ? h('button', { type: 'button', 'data-f': 'cutLeader', onclick: () => { const now = get(m.id); M.update([Object.assign({}, now, { pts: now.pts.slice(0, -1), type: now.pts.length > 5 ? 'callout' : 'text' })]); } }, 'Remove leader') : null));
      }
      body.append(h('h4', null, 'Review'),
        row('Status', select('status', [['open', 'open'], ['done', 'done']], m.status || 'open', (v) => setField('status', v))),
        row('Tier', select('tier', [['', '(none)'], ['minor', 'minor'], ['critical', 'critical']], m.tier || '', (v) => M.update(selected().map((x) => { const o = Object.assign({}, x, { tier: v }); if (!v) delete o.tier; return o; })))));
      body.append(...classBox(list));
    }
    if (active) { const el = body.querySelector(`[data-f="${active}"]`); if (el) el.focus({ preventScroll: true }); }
  }
  UI.panel({ id: 'props', side: 'right', title: 'Properties', icon: '☰', mount(b) { body = b; render(); } });
  SP.on('select', () => { editing = ''; draw(); });
  SP.on('change', (c) => { if (c.keys.some((k) => k.startsWith('mk:') || k === 'meta:classes')) draw(); });

  /* ---------- count totals ---------- */
  let totals = null;
  const drawTotals = () => {
    if (!totals) return;
    totals.textContent = '';
    const all = M.totals(), pages = S.pages(), here = V.current();
    const names = Object.keys(all);
    if (!names.length) { totals.append(h('p', { class: 'pnote' }, 'No count marks yet. Count tool: N.')); return; }
    totals.append(h('table', { id: 'countTable' }, h('tr', null, h('th', null, 'Set'), h('th', null, 'This page'), h('th', null, 'All')),
      names.map((n) => h('tr', { 'data-set': n }, h('td', null, n), h('td', null, all[n].pages[here] || 0), h('td', null, all[n].total)))),
    h('details', null, h('summary', null, 'By page'), names.map((n) => h('p', { class: 'pnote' }, n + ': ' + pages.map((p, i) => (all[n].pages[p.id] ? `${p.label || 'page ' + (i + 1)} = ${all[n].pages[p.id]}` : null)).filter(Boolean).join(', ')))));
  };
  UI.panel({ id: 'counts', side: 'right', title: 'Counts', icon: '№', mount(b) { totals = b; drawTotals(); } });
  SP.on('change', (c) => { if (c.keys.some((k) => k.startsWith('mk:') || k.startsWith('page:'))) drawTotals(); });
  SP.on('page', drawTotals);

  document.head.append(h('style', null, `
    [data-panel="props"] h4 { margin: 10px 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; border-bottom: 1px solid var(--soft); }
    .prow { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
    .prow > span:first-child { flex: 0 0 72px; }
    .prow input[type="number"], .prow select { flex: 1; min-width: 0; }
    .prow input[type="text"] { width: 64px; }
    .prow input[type="color"] { width: 46px; padding: 0 2px; }
    .pnone { display: flex; align-items: center; gap: 3px; white-space: nowrap; }
    .pnone input { min-height: 0; margin: 0; }
    .pgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; }
    .pgrid label { display: flex; align-items: center; gap: 4px; }
    .pgrid label span { min-width: 14px; white-space: nowrap; }
    .pgrid input { width: 100%; min-width: 0; }
    .panelBody textarea, [data-f="clsName"] { width: 100%; margin-bottom: 4px; }
    [data-f="clsCss"] { font: 12px/1.4 ui-monospace, Menlo, monospace; }
    .pbtns { display: flex; flex-wrap: wrap; gap: 4px; }
    .pnote { margin: 4px 0; font-size: 11px; opacity: .75; }
  `));
})();
