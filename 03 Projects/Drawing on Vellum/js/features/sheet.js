/* Drawing on Vellum: the panel about the sheet in use: its number, name and kind, its paper, its cut, a note, and what
   can be done with it. Each group opens and closes. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const PAPER = [
    ['vellum', 'Vellum'],
    ['mylar', 'Mylar'],
    ['trace', 'Trace'],
  ];
  // -1: as wide as suits the sheet, which is what a sheet has until one is chosen.
  const GRID = [
    [-1, 'To suit'],
    [0, 'None'],
    [1, '1"'],
    [3, '3"'],
    [6, '6"'],
    [12, "1'"],
    [24, "2'"],
    [48, "4'"],
  ];

  function names(app, s) {
    const { ui } = app,
      h = ui.el,
      wrong = h('p', { class: 'wrong', role: 'alert' });
    const no = h('input', { value: s.number || '', id: 'pNumber', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Number', change: () => take() });
    const name = h('input', { value: s.name || '', id: 'pName', autocomplete: 'off', placeholder: V.sheets.kindOf(s).name, 'aria-label': 'Name', change: () => take() });
    const take = () => {
      wrong.textContent = V.sheetWork.setNumber(app, s, no.value, name.value);
    };
    const done = (e) => {
      if (e.key === 'Enter') e.target.blur();
    };
    no.addEventListener('keydown', done);
    name.addEventListener('keydown', done);
    return [h('div', { class: 'names' }, h('label', { for: 'pNumber' }, 'Number'), h('label', { for: 'pName' }, 'Name'), no, name), wrong];
  }
  function kind(app, s) {
    const { ui } = app,
      list = Object.entries(V.sheets.KINDS)
        .filter(([, k]) => k.drawing)
        .map(([id, k]) => ({ id, name: k.name, icon: id === 'blank' ? 'sheet' : id }));
    const set = (id) =>
      app.doc.change('Say what a sheet is', (tx) =>
        tx.patch('sheets', s.id, id === 'blank' ? { kind: 'blank', definedBy: null } : V.defineAs(s, id, 'chosen by hand', app.model().model, !app.doc.items(s.id).length))
      );
    return ui.control({ kind: 'choice', id: 'kind', name: 'What it is', value: s.kind, choices: list, set });
  }
  function look(app, s) {
    const { ui } = app,
      set = (name, f) => app.doc.change(name, (tx) => tx.patch('sheets', s.id, f));
    return [
      ui.control({
        kind: 'choice',
        id: 'paper',
        name: 'Paper',
        value: s.paper || 'vellum',
        choices: PAPER.map(([id, name]) => ({ id, name })),
        set: (v) => set('Paper', { paper: v }),
      }),
      ui.control({
        kind: 'choice',
        id: 'grid',
        name: 'Grid',
        value: typeof s.grid === 'number' ? s.grid : -1,
        choices: GRID.map(([id, name]) => ({ id, name })),
        set: (v) => set('Grid', { grid: v < 0 ? null : v }),
      }),
      ui.control({
        kind: 'length',
        id: 'gridsize',
        name: 'Another size',
        value: s.grid > 0 ? s.grid : NaN,
        none: true,
        hint: 'Type it',
        set: (v) => set('Grid', { grid: v > 0 ? v : null }),
      }),
      V.sheets.kindOf(s).view
        ? ui.control({
            kind: 'toggle',
            id: 'model',
            name: 'Show the model under the drawing',
            value: !!s.model,
            set: (v) => set('Model under the drawing', { model: v || null }),
          })
        : null,
    ];
  }
  // The commands about cuts and depth are other files'; each shows here with its choices.
  function cuts(app) {
    const { ui } = app,
      list = V.commands.list().filter((c) => c.group === 'model' && c.on && !c.id.startsWith('stack') && V.commands.can(app, c.id));
    return list.flatMap((c) => {
      const own = c.options ? c.options(app).filter(Boolean) : [];
      return (c.run ? [ui.press(c.id)] : []).concat(own.map(ui.control));
    });
  }
  function keepNote(app, id, text) {
    V.drafts.set('sheet', null);
    app.doc.change('Note on a sheet', (tx) => tx.patch('sheets', id, { note: text.trim() || null }));
  }
  function note(app, s) {
    const box = app.ui.el('textarea', {
      rows: 3,
      value: s.note || '',
      'aria-label': 'Note on this sheet',
      placeholder: 'A note that stays with the sheet',
      input: () => V.drafts.set('sheet', { id: s.id, note: box.value }),
      change: () => keepNote(app, s.id, box.value),
    });
    return box;
  }
  function make(app) {
    const s = app.sheet(),
      { ui } = app,
      h = ui.el;
    if (!s) return h('p', { class: 'soft' }, 'Tap a sheet to choose it. What you can do with it shows here.');
    const drawing = V.sheets.isDrawing(s),
      cut = drawing || s.kind === 'view' ? cuts(app) : [],
      buttons = ['sheet.fold', 'sheet.foldothers', 'sheet.unfoldall', 'sheet.duplicate', 'sheet.archive', 'sheet.previous', 'sheet.next', 'sheet.delete'];
    return [
      ui.group({ id: 's.name', name: 'Number and name', now: V.sheets.title(s), open: true, kids: [names(app, s), drawing ? kind(app, s) : null] }),
      drawing ? ui.group({ id: 's.look', name: 'Paper and grid', open: true, now: (PAPER.find((p) => p[0] === s.paper) || PAPER[0])[1], kids: look(app, s) }) : null,
      cut.length ? ui.group({ id: 's.cut', name: 'Cut and view depth', now: V.views.cutSaid ? V.views.cutSaid(s) : '', kids: cut }) : null,
      ui.group({ id: 's.note', name: 'Note', now: s.note || '', kids: [note(app, s)] }),
      ui.group({
        id: 's.do',
        name: 'This sheet',
        open: true,
        kids: [
          h(
            'div',
            { class: 'acts' },
            buttons.map((id) => ui.press(id))
          ),
        ],
      }),
    ];
  }
  V.feature({
    id: 'sheet',
    start(app) {
      // the page closed before the note was kept
      const late = () => {
        const d = V.drafts.get('sheet');
        if (d && app.doc.sheet(d.id)) keepNote(app, d.id, d.note);
      };
      app.doc.on('open', late);
      late();
    },
    panel: {
      icon: 'this-sheet',
      name: 'This sheet',
      order: 20,
      help: 'The sheet in use: its name, what it is, its paper, its cut, and a note.',
      make: (app, el) =>
        app.ui.live(
          el,
          () => {
            const s = app.sheet();
            return [s, app.doc.shown().length > 1, s && app.doc.items(s.id).length, app.session.get().tool];
          },
          () => make(app)
        ),
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
