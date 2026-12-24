/* Drawing on Vellum: words on a sheet, typed where they will stand. Tap for words alone; drag from a point for words with
   an arrow to it. V.words.edit(app, sheet, item) opens words that are there. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, A = V.annotate;
  let now = null;                                    // { close(keep) } while the box is open

  // Where words begin when their arrow ends at p: to the right of it, or, when it runs to the left, up to it.
  function placed(it, p) {
    const w = A.words(Object.assign({ at: [0, 0] }, it)), left = it.leader && p[0] < it.leader[0][0];
    return G.round([left ? p[0] - w.width : p[0], p[1] - (it.leader ? it.h / 2 : it.h)]);
  }
  // o: { item: a record or a new one without an id, at: (point) => [x, y] on the board, k: pixels an inch, end: where an arrow ends, tool }
  function open(app, sheet, o) {
    if (now) now.close(true);
    const { item } = o, h = app.ui.el, had = !!item.id, size = Math.max(13, item.h / 0.72 * o.k);
    const box = h('textarea', { rows: 1, 'aria-label': 'Words', value: item.text || '', spellcheck: true, autocapitalize: 'sentences', enterkeyhint: 'enter' });
    const done = h('button', { class: 'btn main', type: 'button' }, 'Done'),
      wrap = h('div', { class: 'words' }, box, h('span', null, done, h('small', null, 'Enter starts a new line')));
    const typed = () => Object.assign({}, item, { text: box.value.replace(/\s+$/, '') });
    const note = () => V.drafts.set('words', { sheet: sheet.id, item: typed(), end: o.end, tool: o.tool, had, was: o.item.text });
    let over = false;
    function fit() {
      const it = Object.assign(typed(), { text: box.value || ' ' }), w = A.words(it), at = o.end ? placed(it, o.end) : item.at, [x, y] = o.at(at), room = app.board.el.clientWidth;
      const wide = Math.max(90, w.width * size / (item.h / 0.72) * 1.12 + size);
      box.style.fontSize = `${size}px`; box.style.width = `${Math.min(wide, room - 24)}px`; box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 4}px`;
      wrap.style.left = `${Math.max(8, Math.min(x - 9, room - Math.min(wide, room - 24) - 12))}px`;
      wrap.style.top = `${Math.max(8, Math.min(y - size * 0.2 - 9, app.board.el.clientHeight - box.offsetHeight - 70))}px`;
    }
    function close(keep) {
      if (over) return;
      over = true; now = null; V.drafts.set('words', null);
      wrap.remove();
      app.board.draft(null);
      if (keep) store(app, sheet, o, typed(), had);
    }
    now = { close };
    box.addEventListener('input', () => { fit(); note(); });
    box.addEventListener('keydown', (e) => { e.stopPropagation();
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); close(true); } });
    box.addEventListener('blur', () => root.setTimeout(() => close(true), 0));
    done.addEventListener('pointerdown', (e) => e.preventDefault());      // the box keeps the keyboard until it is done
    done.addEventListener('click', () => close(true));
    app.board.draft(item.leader && !had ? [Object.assign({ id: 'draft', kind: 'line', a: item.leader[0], b: o.end }, kit.look(app, sheet), { weight: 'w1' })] : [],
      { sheet: sheet.id, hide: had ? [item.id] : [] });
    app.board.el.append(wrap);
    fit();
    box.focus({ preventScroll: true }); box.select();
  }
  function store(app, sheet, o, it, had) {
    if (had && it.text === o.item.text) return;
    if (!it.text.trim()) { if (had) app.doc.change('Delete the words', (tx) => tx.remove('items', it.id)); return; }
    if (had) { kit.change(app, 'Change the words', [it], { text: it.text }); return; }
    kit.put(app, sheet, 'Add words', [Object.assign(it, { at: o.end ? placed(it, o.end) : it.at })], o.tool);
  }
  function edit(app, sheet, item) {
    open(app, sheet, { item, at: (p) => app.board.toScreen(sheet, p[0], p[1]), k: 1 / app.board.px(sheet) });
  }
  function begin(g, tip) {
    const { app, sheet } = g, s = kit.style(app), h = kit.textHeight(sheet), p = kit.snap(Object.assign({}, g, { alt: true }));
    const item = Object.assign({ kind: 'text', text: '', at: G.round([p[0], p[1] - h]), h, color: s.color, align: s.align }, s.bold && { bold: true }, s.caps && { caps: true },
      tip && { leader: [G.round(tip)] });
    open(app, sheet, { item, at: (q) => kit.at(g, q), k: 1 / g.px, end: tip ? p : null, tool: 'text' });
  }
  // The page closed while words were being typed: they are put where they were going to stand.
  function late(app) {
    const d = V.drafts.get('words'), sheet = d && app.doc.sheet(d.sheet);
    if (!sheet) return;
    V.drafts.set('words', null);
    const item = d.had ? app.doc.item(d.item.id) : Object.assign({}, d.item, { text: '' });
    if (item) store(app, sheet, { item, end: d.end, tool: d.tool }, d.item, d.had);
  }
  V.feature({ id: 'words.box', start(app) { app.doc.on('leaving', () => V.words.close()); app.doc.on('open', () => late(app)); late(app); } });
  V.words = { edit, open: () => !!now, close: () => { if (now) now.close(true); } };

  V.tool({
    id: 'text', name: 'Text', icon: 'text', keys: ['T'], group: 'draft', cursor: 'text',
    help: 'Tap where the words go. Or drag from a point to where the words go, for words with an arrow. Tap words that are there to change them.',
    down(g) { g.data.tip = kit.snap(g); },
    move(g) {
      if (!g.moved) return;
      kit.paint(g.app, 'snap', null);
      kit.draft(g, [Object.assign({ id: 'draft', sheet: g.sheet.id, kind: 'text', text: 'Words',
        at: placed({ text: 'Words', h: kit.textHeight(g.sheet), leader: [g.data.tip] }, g.raw), h: kit.textHeight(g.sheet), leader: [g.data.tip] },
        { color: kit.style(g.app).color })]);
    },
    up(g) { kit.clear(g.app); begin(g, g.data.tip); },
    tap(g) {
      kit.clear(g.app);
      const had = V.select.at(g.app.doc.items(g.sheet.id).filter((it) => it.kind === 'text'), g.raw, 6 * g.px);
      if (had && !g.space) edit(g.app, g.sheet, had); else begin(g, null);
    },
    cancel(g) { kit.clear(g.app); },
    stop: () => V.words.close(),
    options: (app) => [kit.option(app, 'color'), kit.heightOption(app),
      { kind: 'toggle', id: 'bold', name: 'Bold', value: kit.style(app).bold, set: (bold) => kit.keep(app, { bold }) },
      { kind: 'toggle', id: 'caps', name: 'Capitals', value: kit.style(app).caps, set: (caps) => kit.keep(app, { caps }) },
      { kind: 'choice', id: 'align', name: 'Set', value: kit.style(app).align, choices: kit.aligns, set: (align) => kit.keep(app, { align }) }],
  });
})(window);
