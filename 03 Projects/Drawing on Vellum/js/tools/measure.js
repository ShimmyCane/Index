/* Drawing on Vellum: the scale. Measure between two points; or say what a measured length really is, and the sheet, with
   all that lies on it, is put to that scale. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, L = (n) => V.units.format(n);
  let last = null;                                   // the last measurement: { sheet, length, id }
  const known = (app) => { const q = app.picked().items.find((it) => it.kind === 'measure' || it.kind === 'line');
    return q ? { sheet: app.sheet().id, length: G.dist(q.a, q.b), id: q.id } : last && app.session.get().sheet === last.sheet ? last : null; };

  async function rescale(app, really) {
    const from = known(app), s = from && app.doc.sheet(from.sheet);
    if (!s || !(really > 0) || Math.abs(really - from.length) < 1e-6) return;
    const f = really / from.length, list = app.doc.sheets(), items = (id) => app.doc.items(id), only = V.stacks.rescale(list, s, f, items, false),
      all = s.number ? V.stacks.rescale(list, s, f, items, true) : only;
    const pct = Math.round(f * 1000) / 10, more = all.some.length - only.some.length, name = V.sheets.title(s);
    const n = only.some.length - 1, others = n < 1 ? '' : n === 1 ? ' and the sheet that goes with it' : ` and the ${n} sheets with it`;
    const text = `${L(from.length)} becomes ${L(really)}: ${name}${others} goes to ${pct}%. Every length on it is read anew.${s.model ? ' The model keeps its own size.' : ''}`;
    await new Promise((go) => root.setTimeout(go, 60));      // the Enter that ended the typing must not answer the question
    const ok = await app.ui.ask({ text, yes: 'Change the scale',
      more: more > 0 ? [{ id: 'all', name: `The whole ${V.numbers.level(s.number)} set (${all.some.length} sheets)` }] : [] });
    if (!ok) return;
    const q = ok === 'all' ? all : only;
    app.doc.change('Change the scale', (tx) => {
      for (const [id, fields] of q.sheets) tx.patch('sheets', id, fields);
      for (const [, it] of q.items) tx.put('items', it);
    });
    last = Object.assign({}, from, { length: really });
    kit.used(app, 'measure');
    app.toast(`${name} is now at the scale you gave. Undo puts it back.`);
  }
  kit.points({
    id: 'measure', name: 'Scale', icon: 'measure', keys: ['K'], a: 'a measurement', need: () => 2,
    help: 'Drag along anything to read its length. If you know what it really is, type that: the whole sheet is put to scale.',
    make: (p, app, s) => (p.length > 1 && G.dist(p[0], p[1]) > 1e-4 ? { kind: 'measure', a: G.round(p[0]), b: G.round(p[1]), h: kit.textHeight(s) } : null),
    says: (p) => (p.length > 1 ? L(G.dist(p[0], p[1])) : ''),
    done(app, sheet, it) {
      last = { sheet: sheet.id, length: G.dist(it.a, it.b) };
      app.toast(`${L(last.length)}. If you know what it really is, type it in “Really”.`);
      if (kit.style(app).keeping) return kit.put(app, sheet, 'Keep a measurement', [it], 'measure');
      kit.used(app, 'measure'); shown(app, sheet, it);
      return null;
    },
    options(app) {
      const q = known(app);
      return [{ kind: 'length', id: 'really', name: 'Really', value: q ? q.length : NaN, off: !q, say: 'What the last measured length really is.', set: (v) => rescale(app, v) },
        { kind: 'toggle', id: 'keeping', name: 'Keep it on the sheet', value: !!kit.style(app).keeping, set: (keeping) => kit.keep(app, { keeping }) }].concat(kit.options(app,
          'snap', 'ortho'));
    },
  });
  V.command({
    id: 'item.length', name: 'What it really is', short: 'True size', icon: 'measure', group: 'item', on: ['items'], rank: 12,
    help: 'Say how long this line really is: the whole sheet is put to that scale, with all that goes with it.',
    when: (app) => { const p = app.picked().items; return p.length === 1 && ['measure', 'line'].includes(p[0].kind); },
    options: (app) => [{ kind: 'length', id: 'really', name: 'Really', value: known(app).length, set: (v) => rescale(app, v) }],
  });
  // The last one stays in sight until something else is done.
  function shown(app, sheet, it) { app.board.draft([Object.assign({ id: 'measured', sheet: sheet.id }, it)], { sheet: sheet.id }); app.ui.refresh(); }
})(window);
