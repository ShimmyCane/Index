/* Drawing on Vellum: a window into another project. Choose a project and one of its sheets; a sheet here shows it.
   'link': it shows the other sheet as it is now, under your own lines, and can be refreshed, opened, or bound.
   'copy': its lines are brought in as they are, and the two are separate from then on. sheet.link says where from. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const S = V.sheets, WIDE = 176;
  const seen = new Map();                            // project id -> { updated, got: { project, records, now } or null, busy }
  const now = () => new Date().toISOString();
  let stamp = 0;

  // ---------- the other project, read and kept ----------
  const updatedOf = (app, id) => (app.data.projects().find((p) => p.id === id) || {}).updated || '';
  async function read(app, id) {
    const had = seen.get(id), e = { updated: updatedOf(app, id), got: had ? had.got : undefined, busy: true };
    seen.set(id, e);
    const got = await app.data.readProject(id).catch(() => null);
    if (got) got.now = { model: V.replay(got.records.ops), added: new Set(), changed: new Set(), removed: [], problems: {} };
    Object.assign(e, { got, busy: false });
    stamp++;
    app.board.redraw();
    return got;
  }
  // What a sheet of it shows: { sheet, content }. Its own lines, and those of the sheet it is a live copy of.
  function shows(got, id) {
    const sheet = got && got.records.sheets.find((s) => s.id === id && !s.deleted);
    if (!sheet) return null;
    const on = (sid) => got.records.items.filter((i) => i.sheet === sid).sort((a, b) => (a.z || 0) - (b.z || 0));
    const bare = Object.assign({}, sheet);
    for (const k of ['liesOn', 'opacity', 'copyOf', 'grid', 'wear', 'lenses']) delete bare[k];
    return { sheet: bare, content: { items: (sheet.copyOf ? on(sheet.copyOf) : []).concat(on(sheet.id)), model: sheet.model ? got.now : null } };
  }
  function under(app, ctx, s, how) {
    if (!s.link || s.link.mode !== 'link') return;
    const e = seen.get(s.link.project), from = e && shows(e.got, s.link.sheet);
    if (!e) read(app, s.link.project).catch(app.fail);
    if (from) {
      app.board.paintSheet(ctx, from.sheet, how.box, { win: how.win, content: from.content, bare: true, level: how.level, missing: how.missing, dpr: how.dpr });
      return;
    }
    if (!e || e.busy || how.box.w < 140) return;
    V.flat.hint(ctx, how, [e.got ? 'The sheet this shows was deleted.' : 'The project this shows is not on this device.', `It was “${s.link.name || 'a sheet'}”.`]);
  }
  // A project that is shown here changed: on another device, or in another tab.
  function watch(app) {
    const look = () => { for (const [id, e] of seen) if (!e.busy && e.updated !== updatedOf(app, id)) read(app, id).catch(app.fail); };
    app.data.on('status', look);
    app.doc.on('open', () => { seen.clear(); stamp++; });
  }

  // ---------- bringing it in ----------
  // The outlines of the model on a sheet, as lines of their own.
  function outlines(got, sheet) {
    if (!sheet.model || !S.kindOf(sheet).view) return [];
    const line = (pts) => ({ kind: 'poly', closed: true, color: 'black', pts: pts.map((p) => [p[0], p[1]]) });
    const runs = V.views.shapes(got.now.model, sheet).sort((a, b) => a.near - b.near).flatMap((q) => [q.pts, q.hole, q.face]);
    return runs.filter((p) => p && p.length > 2).map(line);
  }
  function itemsOf(got, from) {
    const page = S.pageOf(from.sheet);
    if (!page) return outlines(got, from.sheet).concat(from.content.items);
    const b = V.pages.boxOf(page);
    return [{ kind: 'picture', u: b.u0, v: b.v0, w: b.w, h: b.h, media: page.id, name: from.sheet.set.name, from: { set: from.sheet.id, page: page.id } }];
  }
  // Every line and picture of it, new here, on sheet `id`, under what is drawn there. Gives how many pictures could not be had.
  async function copyInto(app, got, from, name, id, before) {
    const list = itemsOf(got, from), files = new Map(), groups = new Map(), stem = V.uid('i');
    for (const i of list) if (i.media && !files.has(i.media)) files.set(i.media, await app.data.media.get(i.media).catch(() => null));
    const group = (g) => { if (!groups.has(g)) groups.set(g, V.uid('g')); return groups.get(g); };
    app.doc.change(name, (tx) => {
      before(tx);
      const media = new Map(), low = app.doc.items(id).reduce((m, i) => Math.min(m, i.z || 0), 0) - list.length;
      for (const [old, blob] of files) if (blob) media.set(old, app.data.media.put(blob, { tx, sheet: id, kind: 'picture' }).id);
      list.forEach((i, n) => {
        if (i.media && !media.has(i.media)) return;
        const mine = Object.assign({}, i, { id: `${stem}.${n.toString(36)}`, sheet: id, z: low + n });
        if (i.media) mine.media = media.get(i.media);
        if (i.group) mine.group = group(i.group);
        for (const k of ['project', 'updated', 'built', 'take', 'from17']) delete mine[k];
        tx.put('items', mine);
      });
    });
    return [...files.values()].filter((b) => !b).length;
  }
  const without = (n) => (n ? ` ${n} ${n === 1 ? 'picture is' : 'pictures are'} not on this device and ${n === 1 ? 'was' : 'were'} left out.` : '');
  async function add(app, project, sheet, mode) {
    const got = await read(app, project), from = shows(got, sheet), near = app.sheet();
    if (!from) throw new Error('That sheet is no longer in the other project.');
    const s = from.sheet, id = V.uid('s'), said = `${got.project.name}, ${S.title(s)}`, size = { w: s.w, h: s.h };
    const numbers = app.doc.sheets().map((q) => q.number).filter(Boolean), at = Object.assign(near ? { x: near.x, y: near.y } : {}, size);
    const made = S.make(Object.assign({
      id, kind: S.isDrawing(s) && s.kind !== 'blank' ? s.kind : 'sketch', name: s.name || S.title(s), number: V.numbers.next(numbers), window: s.window, cut: s.cut,
      z: S.topZ(app.doc.sheets()) + 1, link: { project, sheet, mode, at: now(), name: said },
    }, size, S.freeSpot(app.doc.shown(), at)));
    const put = (tx) => tx.put('sheets', made);
    let missing = 0;
    if (mode === 'copy') missing = await copyInto(app, got, from, 'Bring in a sheet', id, put); else app.doc.change('Window into another project', put);
    V.sheetWork.go(app, id);
    app.toast(mode === 'copy' ? `“${said}” is copied here.${without(missing)}` : `This sheet shows “${said}” as it is now. Your lines go over it.`);
  }

  // ---------- choosing ----------
  function thumb(app, got, s) {
    const from = shows(got, s.id), high = Math.round(WIDE * 2 * s.h / s.w), c = app.ui.el('canvas', { width: WIDE * 2, height: high, 'aria-hidden': 'true' });
    const paint = () => app.board.paintSheet(c.getContext('2d'), from.sheet, { x: 0, y: 0, w: c.width, h: high }, { content: from.content, level: 'preview' });
    paint();
    // its pictures are read by then
    if (from.sheet.set || from.content.items.some((i) => i.media)) for (const ms of [500, 2000]) root.setTimeout(() => { if (c.isConnected) paint(); }, ms);
    return c;
  }
  const WAYS = [{ id: 'link', name: 'Keep it linked', say: 'It shows the other sheet as it is now, and follows its changes.' },
    { id: 'copy', name: 'Copy it here', say: 'Its lines come here as they are now, and are yours to change.' }];
  async function choose(app) {
    const { ui, data } = app, h = ui.el, others = data.projects().filter((p) => p.id !== app.doc.project().id);
    if (!others.length) { ui.toast('There is no other project here to look into. Start a second one under Projects.'); return; }
    ui.dialog({ title: 'Window into another project', wide: true, make(el, close) {
      let mode = 'link', turn = 0;
      const grid = h('div', { class: 'windows' }), ways = h('div', { class: 'ways' });
      const pick = h('select', { class: 'field', 'aria-label': 'Project', change: () => show().catch(app.fail) },
        others.map((p) => h('option', { value: p.id }, p.archived ? `${p.name} (archived)` : p.name)));
      const press = (w) => h('button', { 'aria-pressed': w.id === mode, click: () => { mode = w.id; way(); } }, w.name);
      const way = () => ways.replaceChildren(h('div', { class: 'seg', role: 'group', 'aria-label': 'How' }, WAYS.map(press)),
        h('p', { class: 'soft' }, WAYS.find((w) => w.id === mode).say));
      async function show() {
        const mine = ++turn, got = await read(app, pick.value);
        if (mine !== turn) return;
        const list = got ? S.visible(got.records.sheets).filter((s) => s.kind !== 'view').sort(V.sheetWork.byNumber) : [];
        const use = (s) => { close(); add(app, got.project.id, s.id, mode).catch(app.fail); };
        const one = (s) => h('button', { class: 'one', click: () => use(s) }, thumb(app, got, s), h('span', null, S.title(s)));
        const none = h('p', { class: 'soft' }, got ? 'This project has no sheets on the table.' : 'This project is not on this device yet.');
        grid.replaceChildren(...(list.length ? list.map(one) : [none]));
      }
      el.append(pick, ways, grid);
      way();
      show().catch(app.fail);
    } });
  }

  // ---------- a linked sheet ----------
  const linked = (app) => { const s = app.sheet(); return !!s && !!s.link && s.link.mode === 'link'; };
  async function refresh(app) {
    const s = app.sheet(), got = await read(app, s.link.project), from = shows(got, s.link.sheet);
    if (!from) { app.toast(got ? 'The sheet this shows was deleted in the other project.' : 'The other project is not on this device.'); return; }
    const link = Object.assign({}, s.link, { at: now(), name: `${got.project.name}, ${S.title(from.sheet)}` });
    app.doc.change('Refresh the window', (tx) => tx.patch('sheets', s.id, { link }), { undo: false });
    app.toast('It shows the other sheet as it is now.');
  }
  async function original(app) {
    const { project, sheet } = app.sheet().link;
    await app.data.openProject(project);
    if (app.doc.sheet(sheet)) V.sheetWork.go(app, sheet); else app.toast('The sheet was deleted in this project.');
  }
  async function bind(app) {
    const s = app.sheet(), got = await read(app, s.link.project), from = shows(got, s.link.sheet);
    if (!from) { app.toast('There is nothing to bind: the other sheet is not on this device.'); return; }
    const missing = await copyInto(app, got, from, 'Bind the window', s.id, (tx) => tx.patch('sheets', s.id, { link: Object.assign({}, s.link, { mode: 'copy', at: now() }) }));
    app.toast(`The lines are part of this sheet now, and no longer follow the other project.${without(missing)}`);
  }

  V.command({ id: 'link.sheet', name: 'Window into another project', icon: 'window', group: 'sheet', run: choose,
    help: 'Shows a sheet of another project on this table, linked or copied, to draw over or to compare.' });
  const own = [
    ['link.refresh', 'Refresh the window', 'Refresh', 'sync', 'Reads the other project again and shows its sheet as it is now.', refresh],
    ['link.open', 'Open the original', 'Original', 'out', 'Opens the other project at the sheet this one shows.', original],
    ['link.bind', 'Bind the window', 'Bind', 'link', 'Makes the lines it shows part of this sheet. After that it no longer follows the other project.', bind],
  ];
  own.forEach(([id, name, short, icon, help, run], i) => V.command({ id, name, short, icon, help, run, group: 'sheet', on: ['sheet'], when: linked, rank: 5 + i }));
  let app1 = null;
  V.feature({ id: 'linked', start(app) { app1 = app; watch(app); },
    paint: { under: (ctx, s, how) => under(app1, ctx, s, how), stamp: (s) => (s.link ? stamp : 0) } });
})(typeof window !== 'undefined' ? window : globalThis);
