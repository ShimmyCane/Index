/* Drawing on Vellum: the Sheets panel. Every sheet with a small picture, each set in under what it lies on or belongs to.
   A tap goes there. The archive is at the foot. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const WIDE = 88;
  const pictures = new Map(); // sheet id -> { of: [what it was made from], canvas }

  // The picture of a sheet, made when it comes into sight and kept until the sheet changes.
  function small(app, sheet, into) {
    const of = [sheet, app.doc.items(sheet.id), sheet.model || sheet.kind === 'view' ? app.model() : null],
      had = pictures.get(sheet.id);
    if (had && had.of.every((q, i) => q === of[i])) {
      into.replaceChildren(had.canvas);
      return;
    }
    const c = app.board.picture(sheet, WIDE * 2);
    if (!c) return;
    c.setAttribute('aria-hidden', 'true');
    pictures.set(sheet.id, { of, canvas: c });
    into.replaceChildren(c);
  }
  function said(app, s) {
    const n = app.doc.items(s.id).length,
      what = s.set ? `${s.set.pages.length} pages` : n ? `${n} on it` : V.sheets.kindOf(s).view ? 'No lines yet' : 'Empty',
      kind = V.sheets.kindOf(s).name;
    return [s.name === kind ? null : kind, s.kind === 'view' ? null : what, s.folded ? 'folded' : null].filter(Boolean).join(' · ') || kind;
  }

  // Pictures are made only for the rows in sight.
  function watcher(app, el) {
    const seen = (e) => {
      const s = e.isIntersecting && app.doc.sheet(e.target.dataset.sheet);
      if (!s) return;
      eye.unobserve(e.target);
      small(app, s, e.target);
    };
    const eye = new root.IntersectionObserver((list) => list.forEach(seen), { root: el, rootMargin: '200px' });
    return eye;
  }
  function row(app, eye, s, depth, away) {
    const { ui } = app,
      h = ui.el,
      title = V.sheets.title(s) || 'No name';
    const pic = h('span', { class: 'pic', 'data-sheet': s.id, style: { aspectRatio: `${s.w} / ${s.h}` } });
    const press = () => {
      if (away) return app.run('sheet.restore', s.id);
      V.sheetWork.go(app, s.id);
      return ui.phone() && ui.open(null);
    };
    const attrs = { class: 'row', 'data-go': s.id, 'aria-current': app.session.get().sheet === s.id ? 'true' : null, 'data-help': 'Goes to this sheet.', click: press };
    const drop = { class: 'small', 'aria-label': `Delete ${title}`, click: () => app.run('sheet.delete', s.id) };
    eye.observe(pic);
    const words = h('span', null, h('b', null, title), h('small', null, away ? 'Tap to bring it back' : said(app, s)));
    return h('div', { class: 'line', style: { '--in': Math.min(depth, 4) } }, h('button', attrs, pic, words), away ? h('button', drop, ui.icon('delete')) : null);
  }
  function rows(app, eye) {
    const shown = V.sheetWork.inOrder(app),
      find = (id) => shown.find((q) => q.id === id);
    const on = (s) => find(s.liesOn),
      bubbled = (s) => find(s.lenses && s.lenses[0] && s.lenses[0].on);
    const tree = V.numbers.tree(shown, on, bubbled);
    if (tree.length) return tree.map(({ item, depth }) => row(app, eye, item, depth));
    return [app.ui.el('p', { class: 'soft' }, 'No sheets yet. Press “New sheet”.')];
  }
  const inArchive = (app) =>
    app.doc
      .sheets()
      .filter((s) => s.archived)
      .sort(V.sheetWork.byNumber);
  function archive(app, eye) {
    const away = inArchive(app);
    return away.length ? app.ui.group({ id: 'archive', name: 'Archive', now: String(away.length), kids: away.map((s) => row(app, eye, s, 0, true)) }) : [];
  }
  const MAKE = ['sheet.new', 'sheet.newplan', 'sheet.newview', 'sheet.foldothers', 'sheet.spread', 'sheet.stagger'];

  function panel(app, el) {
    const { ui } = app,
      h = ui.el,
      list = h('div', { class: 'sheetlist' }),
      old = h('div'),
      bar = h('div', { class: 'acts' }),
      eye = watcher(app, el);
    const key = () => [app.session.get().sheet, app.doc.sheets().map((s) => [s.id, s.updated, app.doc.items(s.id).length])];
    const paint = ui.live(list, key, () => rows(app, eye));
    const paintOld = ui.live(
      old,
      () => inArchive(app).map((s) => [s.id, s.updated]),
      () => archive(app, eye)
    );
    const paintBar = ui.live(
      bar,
      () => [app.doc.shown().length > 1, !!app.sheet(), ui.phone()],
      () => (ui.phone() ? [] : MAKE.map((id) => ui.press(id)))
    );
    el.append(bar, list, old);
    root.setTimeout(() => {
      const now = list.querySelector('[aria-current]');
      if (now) now.scrollIntoView({ block: 'nearest' });
    });
    return () => {
      paintBar();
      paint();
      paintOld();
    };
  }

  V.command({
    id: 'app.sheets',
    name: 'Sheets',
    icon: 'sheets',
    group: 'look',
    phone: true,
    help: 'The list of all the sheets, with small pictures. Tap one to go there.',
    active: (app) => app.session.get().panel === 'sheets',
    run: (app) => app.ui.open(app.session.get().panel === 'sheets' ? null : 'sheets'),
  });
  V.feature({
    id: 'sheets',
    start: (app) => app.doc.on('open', () => pictures.clear()),
    panel: { icon: 'sheets', name: 'Sheets', order: 10, make: panel, help: 'Every sheet in the project, with a small picture.' },
  });
})(typeof window !== 'undefined' ? window : globalThis);
