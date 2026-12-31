/* ShimmyPDF review/list: the markup list along the bottom. Filter, sort, counts, go to, CSV; the filter also hides
   markups on the drawing (screen only: saving and printing still hold everything). */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, V = SP.viewer;
  const R = SP.review = SP.review || {};
  const style = document.createElement('style');
  style.textContent = `
    .rv-bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 6px; }
    .rv-bar label { display: flex; gap: 3px; align-items: center; font-size: 12px; }
    .rv-bar input[type=search] { width: 150px; }
    .rv-counts { display: inline-flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: 0 16px 4px 0; font-size: 12px; }
    .rv-table { margin-bottom: 4px; width: calc(100% - 56px); }
    .rv-counts button { min-height: 24px; padding: 0 7px; font-size: 12px; }
    .rv-note { background: var(--mark); padding: 0 6px; }
    .rv-table th button { border: 0; background: none; font-weight: 600; padding: 0; }
    .rv-table tbody tr { cursor: pointer; }
    .rv-table tbody tr:hover { background: var(--paper); }
    .rv-table tbody tr[aria-selected="true"] { background: var(--mark); }
    .rv-table td.rv-text { max-width: 340px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rv-table select { min-height: 24px; padding: 0 2px; }
    .rv-crit { font-weight: 700; color: #8c1c13; }
    .rv-more { padding: 6px; font-size: 12px; }
    @media (pointer: coarse) { .rv-counts button, .rv-table select { min-height: 38px; } }
  `;
  document.head.append(style);

  const blank = () => ({ page: '', type: '', author: '', status: '', tier: '', from: '', to: '', q: '' });
  let filter = blank(), hide = true, sort = { by: 'page', dir: 1 }, limit = 500, root = null, timer = null;
  const day = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const COLS = [['page', 'Page'], ['type', 'Type'], ['text', 'Text'], ['author', 'Author'], ['date', 'Date'], ['status', 'Status'], ['tier', 'Tier']];

  function pageMap() { const map = new Map(); SP.store.pages().forEach((p, i) => map.set(p.id, { n: i + 1, label: p.label || String(i + 1) })); return map; }
  const typeName = (m) => { const t = SP.types.get(m.type); return (t ? t.label : m.type) + (m.type === 'change' && m.data && m.data.kind ? ` (${m.data.kind})` : ''); };
  function row(m, pages) {
    const p = pages.get(m.page) || { n: 0, label: '?' };
    return { m, id: m.id, pageId: m.page, page: p.n, pageLabel: p.label, type: typeName(m), typeKey: m.type, text: m.text || '', author: m.author || '', date: day(m.at), at: m.at || '', status: m.status || 'open', tier: m.tier || '' };
  }
  const matches = (r) => (!filter.page || r.pageId === filter.page) && (!filter.type || r.typeKey === filter.type) && (!filter.author || r.author === filter.author) &&
    (!filter.status || r.status === filter.status) && (!filter.tier || (filter.tier === 'none' ? !r.tier : r.tier === filter.tier)) &&
    (!filter.from || r.date >= filter.from) && (!filter.to || r.date <= filter.to) &&
    (!filter.q || (r.text + ' ' + r.type + ' ' + r.author + ' ' + r.pageLabel).toLowerCase().includes(filter.q.toLowerCase()));
  const active = () => Object.values(filter).some(Boolean);
  function rows() {
    const pages = pageMap(), all = SP.store.markups().map((m) => row(m, pages));
    const key = sort.by === 'date' ? 'at' : sort.by;
    const rank = { critical: 0, minor: 1, '': 2 };
    const shown = all.filter(matches).sort((a, b) => {
      const c = key === 'page' ? a.page - b.page : key === 'tier' ? rank[a.tier] - rank[b.tier] : String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true });
      return c * sort.dir || a.page - b.page || a.at.localeCompare(b.at);
    });
    return { all, shown };
  }
  function applyFilter() {
    V.filter = hide && active() ? (m) => matches(row(m, pageMap())) : null;
    if (V.filter) {
      const keep = SP.selection.ids().filter((id) => V.filter(SP.store.get('mk:' + id)));
      if (keep.length !== SP.selection.ids().length) { SP.selection.set(keep); return; }
    }
    V.refresh();
  }
  function set(more) { Object.assign(filter, more); limit = 500; applyFilter(); draw(); }

  function goTo(id) {
    const m = SP.store.get('mk:' + id);
    if (!m) return;
    UI.use('select'); SP.selection.set([id]); V.goTo(m.page);
    const el = V.pageEl(m.page), view = document.getElementById('view');
    if (!el) return;
    const b = SP.types.bbox(m), z = V.zoom(), pb = el.getBoundingClientRect(), vb = view.getBoundingClientRect();
    view.scrollLeft += pb.left + (b.x + b.w / 2) * z - (vb.left + view.clientWidth / 2);
    view.scrollTop += pb.top + (b.y + b.h / 2) * z - (vb.top + view.clientHeight / 2);
  }
  function change(id, field, value) {
    const m = SP.store.get('mk:' + id);
    if (!m) return;
    SP.store.tx((t) => { const next = Object.assign({}, m); if (value) next[field] = value; else delete next[field]; t.put('mk:' + id, next); });
  }

  // CSV. A cell that a spreadsheet would read as a formula gets a leading apostrophe.
  const cell = (v) => { let s = String(v === undefined || v === null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv() {
    const out = [['page', 'page label', 'type', 'text', 'author', 'date', 'status', 'tier', 'x', 'y', 'width', 'height', 'id']];
    rows().shown.forEach((r) => { const b = SP.types.bbox(r.m), n = (v) => Math.round(v * 10) / 10; out.push([r.page, r.pageLabel, r.type, r.text, r.author, r.at, r.status, r.tier, n(b.x), n(b.y), n(b.w), n(b.h), r.id]); });
    return out.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  R.download = (name, text, mime) => {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  R.baseName = () => ((SP.doc && SP.doc.name) || 'document').replace(/\.pdf$/i, '');
  function exportCsv() {
    if (!SP.store.markups().length) { UI.toast('No markups to export yet.'); return; }
    R.download(R.baseName() + '-markups.csv', '\ufeff' + csv(), 'text/csv');
  }

  function select(key, name, options) {
    const s = h('select', { 'data-filter': key, onchange: (e) => set({ [key]: e.target.value }) }, h('option', { value: '' }, 'all'), options.map(([v, l]) => h('option', { value: v }, l)));
    s.value = filter[key];
    return h('label', null, name, s);
  }
  function tally(list, keyOf, labelOf) {
    const map = new Map();
    list.forEach((r) => { const k = keyOf(r); const e = map.get(k) || { k, label: labelOf(r), n: 0 }; e.n++; map.set(k, e); });
    return [...map.values()];
  }
  let parts = null;
  function build(body) {
    root = body;
    parts = { bar: h('div', { class: 'rv-bar' }), counts: h('div'), table: h('div') };
    body.append(parts.bar, parts.counts, parts.table);
  }
  function drawBar(all) {
    const focus = document.activeElement, key = focus && parts.bar.contains(focus) && focus.dataset.filter;
    const pages = tally(all, (r) => r.pageId, (r) => r.pageLabel).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    const types = tally(all, (r) => r.typeKey, (r) => { const t = SP.types.get(r.typeKey); return t ? t.label : r.typeKey; });
    const users = tally(all, (r) => r.author, (r) => r.author);
    // The search box is kept, so typing in it is not interrupted.
    const q = parts.q || (parts.q = h('input', { type: 'search', 'data-filter': 'q', placeholder: 'search text', 'aria-label': 'Search markups', oninput: (e) => set({ q: e.target.value }) }));
    if (q.value !== filter.q) q.value = filter.q;
    [...parts.bar.children].forEach((c) => { if (c !== q) c.remove(); });
    if (!q.parentNode) parts.bar.append(q);
    parts.bar.append(
      select('page', 'Page', pages.map((e) => [e.k, e.label])),
      select('type', 'Type', types.map((e) => [e.k, e.label])),
      select('author', 'Author', users.map((e) => [e.k, e.label])),
      select('status', 'Status', [['open', 'open'], ['done', 'done']]),
      select('tier', 'Tier', [['critical', 'critical'], ['minor', 'minor'], ['none', 'no tier']]),
      ...['from', 'to'].map((k) => h('label', null, k, h('input', { type: 'date', 'data-filter': k, value: filter[k], onchange: (e) => set({ [k]: e.target.value }) }))),
      h('label', null, h('input', { type: 'checkbox', 'data-filter': 'hide', checked: hide, onchange: (e) => { hide = e.target.checked; applyFilter(); draw(); } }), 'hide others on drawing'),
      h('button', { type: 'button', 'data-rv': 'clear', disabled: !active(), onclick: () => set(blank()) }, 'Clear filters'),
      h('button', { type: 'button', 'data-rv': 'csv', disabled: !all.length, onclick: exportCsv }, 'Export CSV'));
    if (key && key !== 'q') { const again = parts.bar.querySelector(`[data-filter="${key}"]`); if (again) again.focus(); }
  }
  function drawCounts(all, shown) {
    const line = (title, key, list) => h('div', { class: 'rv-counts', 'data-count': key }, h('strong', null, title), list.map((e) => h('button', { type: 'button', 'data-value': e.k, 'aria-pressed': String(filter[key] === e.k), onclick: () => set({ [key]: filter[key] === e.k ? '' : e.k }) }, `${e.label}: ${e.n}`)));
    parts.counts.textContent = '';
    if (!all.length) return;
    parts.counts.append(
      h('div', { class: 'rv-counts' }, h('span', { class: 'rv-total' }, `${shown.length} of ${all.length} markups`), hide && shown.length < all.length ? h('span', { class: 'rv-note' }, `${all.length - shown.length} hidden on the drawing by this filter`) : null),
      line('By page', 'page', tally(shown, (r) => r.pageId, (r) => 'p. ' + r.pageLabel)),
      line('By type', 'type', tally(shown, (r) => r.typeKey, (r) => { const t = SP.types.get(r.typeKey); return t ? t.label : r.typeKey; })),
      line('By user', 'author', tally(shown, (r) => r.author, (r) => r.author)));
  }
  function drawTable(all, shown) {
    parts.table.textContent = '';
    if (!all.length) { parts.table.append(h('div', { class: 'rv-more' }, 'No markups yet. Everything you add is listed here.')); return; }
    const picked = new Set(SP.selection.ids());
    const pick = (r, field, options) => h('select', { 'data-edit': field, 'aria-label': field, onclick: (e) => e.stopPropagation(), onchange: (e) => change(r.id, field, e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: r[field] === v }, l)));
    const head = h('tr', null, COLS.map(([k, l]) => h('th', { 'aria-sort': sort.by === k ? (sort.dir > 0 ? 'ascending' : 'descending') : null }, h('button', { type: 'button', 'data-sort': k, onclick: () => { sort = { by: k, dir: sort.by === k ? -sort.dir : 1 }; draw(); } }, l + (sort.by === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : '')))));
    const tbody = h('tbody', null, shown.slice(0, limit).map((r) => h('tr', { 'data-row': r.id, tabindex: 0, 'aria-selected': String(picked.has(r.id)), onclick: () => goTo(r.id), onkeydown: (e) => { if (e.key === 'Enter' && e.target.tagName === 'TR') { e.preventDefault(); goTo(r.id); } } },
      h('td', null, r.pageLabel), h('td', null, r.type), h('td', { class: 'rv-text', title: r.text }, r.text), h('td', null, r.author), h('td', null, r.date),
      h('td', null, pick(r, 'status', [['open', 'open'], ['done', 'done']])),
      h('td', { class: r.tier === 'critical' ? 'rv-crit' : null }, pick(r, 'tier', [['', '–'], ['minor', 'minor'], ['critical', 'critical']])))));
    parts.table.append(h('table', { class: 'rv-table' }, h('thead', null, head), tbody));
    if (shown.length > limit) parts.table.append(h('div', { class: 'rv-more' }, `${limit} of ${shown.length} shown. `, h('button', { type: 'button', onclick: () => { limit += 1000; draw(); } }, 'Show more')));
  }
  function draw() {
    if (!root) return;
    const { all, shown } = rows();
    drawBar(all); drawCounts(all, shown); drawTable(all, shown);
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(draw, 30); };

  UI.panel({ id: 'markups', side: 'bottom', title: 'Markups', icon: '☰', mount(body) { build(body); draw(); } });
  SP.on('change', (c) => { if (c.keys.some((k) => k.startsWith('mk:') || k.startsWith('page:'))) later(); });
  SP.on('select', (ids) => {
    if (!parts) return;
    const set = new Set(ids);
    parts.table.querySelectorAll('tr[data-row]').forEach((tr) => tr.setAttribute('aria-selected', String(set.has(tr.dataset.row))));
  });
  SP.on('opened', () => { filter = blank(); limit = 500; applyFilter(); later(); });
  UI.command({ id: 'review.csv', label: 'Export markup list (CSV)', menu: 'Review', run: exportCsv });
  R.list = { csv, rows: () => rows().shown, set, goTo };
})();
