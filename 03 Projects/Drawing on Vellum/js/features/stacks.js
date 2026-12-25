/* Drawing on Vellum: sheets laid over each other, as tracing paper is: lay one over another, see through it, lift it off,
   lift the layers apart, call up all the sheets under a number, make a live copy, and turn a sheet over to shade its back. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), S = V.sheets;
  const write = (app, name, fields, how) => app.doc.change(name, (tx) => { for (const [id, f] of fields) tx.patch('sheets', id, f); }, how);
  const list = (app) => app.doc.sheets(), stackOf = (app) => { const s = app.sheet(); return s ? S.stack(list(app), s) : []; }, top = (s) => !!s && !!s.liesOn;
  const middle = (app) => { const r = app.board.el.getBoundingClientRect(); return [r.left + r.width / 2 - 140, r.top + r.height / 3]; };

  // ---------- laid over, and off again ----------------------------------------------------------------------
  function places(app) {                             // what this sheet could lie on, the nearest first
    const s = app.sheet();
    if (!s) return [];
    const bases = app.doc.shown().filter((q) => !q.liesOn && q.kind !== 'view' && !q.folded && S.canLay(list(app), s, q));
    return bases.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
  }
  function layOn(app, s, onto) {
    write(app, 'Lay over', S.lay(list(app), s, onto));
    app.board.fit(stackOf(app), { ease: true });
    app.toast(`${S.title(s)} lies on ${S.title(onto)}. “See through” sets how much shows.`);
  }
  function lay(app) {
    const s = app.sheet(), all = places(app);
    if (all.length === 1) layOn(app, s, all[0]);
    else app.ui.menu(middle(app), [{ head: `Lay ${S.title(s)} over` }].concat(all.map((q) => ({ name: S.title(q), icon: 'sheet', run: () => layOn(app, s, q) }))));
  }
  function lift(app) { const s = app.sheet(); write(app, 'Lift off', S.lift(list(app), s)); app.board.fit([app.doc.sheet(s.id)], { ease: true }); }

  // ---------- lifted apart ---------------------------------------------------------------------------------------
  const go = (app, near) => (id) => {
    const s = app.doc.sheet(id);
    if (!s) return;
    if (s.archived || s.folded) app.setSheet('Unfold the sheet', s, { archived: null, folded: false }, { undo: false });
    app.board.choose(app.doc.sheet(id));
    if (!near) app.board.fit([app.doc.sheet(id)], { ease: true });
  };
  function apart(app) {
    const all = stackOf(app), f = app.board.frame(all[0]).body;
    V.lifted.open(app, { ids: all.map((s) => s.id), name: S.title(all[0]), box: { x: f.x, y: f.y, w: f.w, h: f.h }, go: go(app, true),
      reorder: (ids) => write(app, 'Change the order', S.reorder(list(app), ids)) });
  }
  // Every sheet under a number: "A1" takes A1, A1.1, A1.2 and what lies on them.
  function show(app, key) {
    const all = V.stacks.under(list(app), key), el = app.board.el;
    if (!all.length) { app.toast(`No sheet has a number under ${key} yet.`); return; }
    if (all.length === 1) { go(app)(all[0].id); return; }
    const first = all[0], w = Math.min(el.clientWidth * 0.62, el.clientHeight * 0.62 * first.w / first.h), h = w * first.h / first.w,
      box = { x: (el.clientWidth - w) / 2, y: (el.clientHeight - h) / 2, w, h };
    V.lifted.open(app, { ids: all.map((s) => s.id), name: key === 'all' ? 'All sheets' : `${key} stack`, box, go: go(app),
      reorder: (ids) => write(app, 'Change the order', V.stacks.sorted(list(app), ids)) });
  }
  function choose(app, key) {
    if (key) { show(app, key === 'all' ? key : V.numbers.clean(key) || key); return; }
    const some = V.stacks.offers(list(app));
    app.ui.menu(middle(app), [{ head: 'Show the stack' }].concat(some.map((q) => ({ name: q.key === 'all' ? 'All of them' : q.key, say: `${q.count} sheets`, icon: 'stack',
      run: () => show(app, q.key) }))));
  }

  // ---------- a live copy, and the back ----------------------------------------------------------------------------
  function copy(app) {
    const s = app.sheet(), made = V.stacks.copyOf(list(app), s, V.uid('s'));
    app.doc.change('Make a live copy', (tx) => tx.put('sheets', made));
    app.session.set({ sheet: made.id }); app.board.fit([s, made], { ease: true });
    app.toast(`${made.number} always shows what is on ${S.title(s)}. What you draw on it stays its own.`);
  }
  function turn(app, id) {
    if (V.back.now() === id) return;
    V.back.turn(id); app.board.redraw(); app.ui.refresh();
  }
  function over(app, c, sheet, how) {
    if (!V.back.on(sheet.id) || !sheet.window) return;
    app.board.paintSheet(c, sheet, how.box, { win: how.win, behind: true, level: 'live' });
    c.font = '600 13px system-ui, sans-serif'; c.fillStyle = 'rgba(45, 42, 38, .55)'; c.fillText('The back of the sheet', how.box.x + 12, how.box.y + 22);
  }

  const pct = (v) => `${v}%`, C = (id, name, icon, help, when, run,
    more) => V.command(Object.assign({ id: `stack.${id}`, name, icon, help, group: 'sheet', on: ['sheet'], when: (a) => !!a.sheet() && !!when(a, a.sheet()), run }, more));
  C('lay', 'Lay it over another', 'lay', 'Lays this sheet over another like tracing paper. They then move and slide together.', (a) => places(a).length, lay,
    { short: 'Lay over', rank: 40, on: ['sheet', 'view'] });
  C('lift', 'Lift it off', 'lift', 'Takes this sheet off the ones it lies on.', (a, s) => top(s), lift, { short: 'Lift off', rank: 41, on: ['sheet', 'view'] });
  C('see', 'See through', 'see', 'How much of what is under this sheet shows through it.', (a, s) => top(s), undefined, { rank: 15, on: ['sheet', 'view'],
    options: (a) => { const s = a.sheet(); return [{ kind: 'slider', id: 'opacity', name: 'Paper', min: 5, max: 100, step: 5,
      value: Math.round((s.opacity === undefined ? 1 : s.opacity) * 100), show: pct,
      set: (v) => a.doc.change('See through', (tx) => tx.patch('sheets', s.id, { opacity: v / 100 }), { join: `see:${s.id}` }) }]; } });
  C('apart', 'Lift the layers apart', 'stack', 'Shows each sheet of this stack above the next. Tap one to go to it, or drag one to change the order.',
    (a) => stackOf(a).length > 1, apart, { short: 'Apart', rank: 16, on: ['sheet', 'view'] });
  C('show', 'Show a number stack', 'stack', 'All the sheets under one number, such as A1, lifted apart. You can also say “show me the A1 stack”.', () => true, choose,
    { short: 'Stacks', rank: 80, on: undefined, phone: true, when: (a) => V.stacks.offers(list(a)).length > 0 });
  C('copy', 'Live copy', 'copy', 'Another sheet that always shows what is on this one, now and later, with room for lines of its own.', (a, s) => S.isDrawing(s), copy,
    { rank: 81 });
  C('lock', 'Hold it in place', 'lock', 'The sheet can no longer be moved, stretched or slid by accident. You can still draw on it.', () => true,
    (a) => { const s = a.sheet(); a.doc.change(s.locked ? 'Let the sheet go' : 'Hold the sheet', (tx) => tx.patch('sheets', s.id, { locked: s.locked ? null : true })); },
      { short: 'Hold', rank: 82, on: ['sheet', 'view', 'prints'], active: (a) => !!(a.sheet() || {}).locked });
  C('back', 'Turn it over', 'flip', 'Shows the back of the sheet, to shade it. The colour shows through softly on the front, as on real vellum.',
    (a, s) => S.isDrawing(s) && !!s.window, (a) => {
    const s = a.sheet();
    if (V.back.on(s.id)) { turn(a, null); return; }
    a.session.set({ tool: 'shade' }); turn(a, s.id); a.toast('This is the back. Shade it, then turn it over again.');
  }, { short: 'Turn over', rank: 83, active: (a) => V.back.on(a.session.get().sheet) });

  let app = null;
  V.feature({ id: 'stacks', paint: { over: (c, s, how) => over(app, c, s, how) }, start(a) {
    app = a;
    a.session.on('change', ({ now, was }) => { if (V.back.now() && ((now.tool !== was.tool && now.tool !== 'shade') || !V.back.on(now.sheet))) turn(a, null); });
    a.doc.on('open', () => { V.back.turn(null); });
  } });
})(window);
