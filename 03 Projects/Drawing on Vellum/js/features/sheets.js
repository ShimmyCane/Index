/* Drawing on Vellum: what can be done with whole sheets: new, name, fold, archive, delete, copy, lay out, go to. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const S = V.sheets,
    HERE = ['sheet', 'prints', 'view'];
  let askAgain = 0; // deleting asks again after this time

  const byNumber = (a, b) =>
    a.number && b.number ? V.numbers.compare(a.number, b.number) : a.number ? -1 : b.number ? 1 : String(a.name || '').localeCompare(b.name || '');
  // The sheets one can go to, in order: not the ones put away, nor a trace whose page is turned.
  const inOrder = (app) => app.doc.shown().slice().sort(byNumber);
  const called = (s) => S.title(s) || 'this sheet';

  // Shows a sheet, wherever it is: out of the archive, unfolded, in use, and close.
  function go(app, id) {
    let s = app.doc.sheet(id);
    if (!s) return;
    if (s.archived) app.run('sheet.restore', id);
    if (s.page) turnTo(app, s);
    s = app.doc.sheet(id);
    if (s.folded) app.setSheet('Unfold', s, { folded: null }, { undo: false });
    app.session.set({ sheet: id });
    app.board.fit([app.doc.sheet(id)]);
  }
  // A trace shows with its page only: turn the set to it.
  function turnTo(app, s) {
    const set = app.doc.sheet(s.liesOn),
      at = set && set.set ? set.set.pages.findIndex((p) => p.id === s.page) : -1;
    if (at >= 0 && at !== set.set.at) app.doc.change('Turn to a page', (tx) => tx.patch('sheets', set.id, { set: Object.assign({}, set.set, { at }) }), { undo: false });
  }
  const model = (app) => app.model().model;
  const topOf = (app) => S.topZ(app.doc.sheets()) + 1;
  const used = (app) =>
    app.doc
      .sheets()
      .map((s) => s.number)
      .filter(Boolean);

  function add(app, name, o) {
    const near = app.sheet(),
      at = near ? { x: near.x, y: near.y } : { x: 0, y: 0 };
    const s = S.make(Object.assign({ id: V.uid('s'), z: topOf(app) }, S.freeSpot(app.doc.shown(), at), o));
    app.doc.change(name, (tx) => tx.put('sheets', s));
    go(app, s.id);
    return s;
  }
  function addPlan(app) {
    const s = S.make({ id: 'x', number: V.numbers.next(used(app)) }),
      fields = V.defineAs(s, 'plan', 'New plan', model(app), true);
    add(app, 'New plan', Object.assign({ number: s.number }, fields));
  }

  // Number and name together. The number must be one, and not in use.
  function rename(app) {
    const s = app.sheet(),
      h = app.ui.el;
    app.ui.dialog({
      title: 'Number and name',
      make(el, close) {
        const no = h('input', { class: 'field', id: 'sheetNumber', value: s.number || '', autocomplete: 'off', autocapitalize: 'characters' }),
          name = h('input', { class: 'field', id: 'sheetName', value: s.name || '', autocomplete: 'off' });
        const wrong = h('p', { class: 'wrong', role: 'alert' });
        const done = (e) => {
          e.preventDefault();
          const bad = setNumber(app, s, no.value, name.value);
          if (bad) {
            wrong.textContent = bad;
            no.focus();
          } else close();
        };
        el.append(
          h(
            'form',
            { class: 'form', submit: done },
            h('label', { for: 'sheetNumber' }, 'Number'),
            no,
            h('p', { class: 'soft' }, 'A letter, then figures if you like: A, A1, A1.2. Sheets under one number make a stack.'),
            h('label', { for: 'sheetName' }, 'Name'),
            name,
            wrong,
            h('div', { class: 'answers' }, h('button', { class: 'btn', click: close }, 'Cancel'), h('button', { class: 'btn main', type: 'submit' }, 'Done'))
          )
        );
      },
    });
  }
  // Gives a sheet its number and name. Says what is wrong, or nothing.
  function setNumber(app, s, number, name) {
    const typed = String(number || '').trim(),
      no = typed ? V.numbers.clean(typed) : '',
      now = app.doc.sheet(s.id);
    if (no === null) return `“${typed}” is not a sheet number. Try A, A1 or A1.2.`;
    const other = no && app.doc.sheets().find((q) => q.id !== s.id && q.number === no);
    if (other) return `${no} is in use${other.archived ? ' by an archived sheet' : ''}: ${other.name || S.kindOf(other).name}.`;
    if (no !== (now.number || '') || String(name).trim() !== (now.name || ''))
      app.doc.change('Name a sheet', (tx) => tx.patch('sheets', s.id, { number: no || null, name: String(name).trim() || null }));
    return '';
  }

  const foldOthers = (app) => {
    const mine = new Set(S.stack(app.doc.shown(), app.sheet()).map((s) => s.id));
    app.doc.change('Fold the others', (tx) => {
      for (const s of app.doc.shown()) if (!mine.has(s.id) && !s.folded) tx.patch('sheets', s.id, { folded: true });
    });
  };
  function nextAfter(app, id) {
    const list = inOrder(app),
      i = list.findIndex((s) => s.id === id),
      q = list[i + 1] || list[i - 1];
    return q ? q.id : null;
  }
  function archive(app) {
    const s = app.sheet(),
      then = nextAfter(app, s.id);
    app.doc.change('Archive a sheet', (tx) => tx.patch('sheets', s.id, { archived: true }));
    app.session.set({ sheet: then });
    app.toast(`${called(s)} is in the archive, at the foot of the Sheets panel.`);
  }
  function restore(app, id) {
    const s = app.doc.sheet(id);
    if (!s) {
      app.session.set({ panel: 'sheets' });
      return;
    }
    const place = s.liesOn && S.shown(app.doc.sheet(s.liesOn)) ? {} : S.freeSpot(app.doc.shown(), { w: s.w, h: s.h, x: s.x, y: s.y });
    app.doc.change('Bring back a sheet', (tx) => tx.patch('sheets', id, Object.assign({ archived: null, z: topOf(app) }, place)));
    app.session.set({ sheet: id });
  }
  async function remove(app, id) {
    const s = id ? app.doc.sheet(id) : app.sheet(),
      items = app.doc.items(s.id).length;
    if (Date.now() > askAgain) {
      const what = items ? ` and ${items === 1 ? 'the 1 thing' : `the ${items} things`} on it` : '';
      const copies = app.doc.sheets().filter((q) => q.copyOf === s.id);
      const answer = await app.ui.ask({
        text: `Delete ${called(s)}${what}?${copies.length ? ` ${copies.map(called).join(', ')} shows a live copy of it and will be empty.` : ''}`,
        yes: 'Delete',
        danger: true,
        more: [{ id: 'minute', name: 'Delete, and don’t ask for 1 minute' }],
      });
      if (!answer) return;
      if (answer === 'minute') askAgain = Date.now() + 60000;
    }
    const then = app.session.get().sheet === s.id ? nextAfter(app, s.id) : app.session.get().sheet;
    app.doc.change('Delete a sheet', (tx) => {
      for (const i of app.doc.items(s.id)) tx.remove('items', i.id);
      for (const w of app.doc.all('words')) if (w.sheet === s.id) tx.remove('words', w.id);
      for (const q of app.doc.sheets()) if (q.liesOn === s.id) tx.patch('sheets', q.id, { liesOn: null, opacity: null }); // what lay on it stands alone
      tx.remove('sheets', s.id);
      for (const m of app.doc.all('media')) if (m.sheet === s.id) app.data.media.remove(tx, m.id); // last: a page still in its set counts as used
    });
    app.session.set({ sheet: then });
  }
  // The first free number under this one: A1 for A, A1.1 for A1.
  function under(app, no) {
    const all = new Set(used(app)),
      join = /\d/.test(no) ? '.' : '';
    for (let i = 1; i < 1000; i++) if (!all.has(`${no}${join}${i}`)) return V.numbers.clean(`${no}${join}${i}`) || V.numbers.next(used(app));
    return '';
  }
  function duplicate(app) {
    const s = app.sheet(),
      id = V.uid('s'),
      groups = new Map(),
      number = s.number ? under(app, s.number) : undefined;
    const spot = S.freeSpot(app.doc.shown(), { w: s.w, h: s.h, x: s.x, y: s.y }),
      fresh = (g) => {
        if (!groups.has(g)) groups.set(g, V.uid('g'));
        return groups.get(g);
      };
    app.doc.change('Duplicate a sheet', (tx) => {
      const copy = Object.assign({}, s, spot, { id, number, z: topOf(app) });
      for (const k of ['liesOn', 'order', 'opacity', 'page', 'lenses', 'locked', 'snip']) delete copy[k];
      tx.put('sheets', copy);
      for (const i of app.doc.items(s.id)) tx.put('items', Object.assign({}, i, { id: V.uid('i'), sheet: id }, i.group ? { group: fresh(i.group) } : null));
    });
    go(app, id);
  }

  // Every stack in number order, laid out by at(stack, i) -> { x, y }.
  function arrange(app, name, layout) {
    const shown = app.doc.shown(),
      bases = inOrder(app).filter((s) => !S.base(shown, s)),
      places = layout(bases);
    app.doc.change(name, (tx) =>
      bases.forEach((s, i) => {
        for (const [id, f] of S.together(shown, s, places[i])) tx.patch('sheets', id, f);
      })
    );
    app.board.fit(null);
  }
  function rows(bases) {
    // side by side, about as wide as a screen is to its height
    const wide = Math.sqrt(bases.reduce((n, s) => n + (S.size(s).w + 40) * (S.size(s).h + 46), 0) * 1.5),
      out = [];
    let x = 0,
      y = 0,
      high = 0;
    for (const s of bases) {
      const q = S.size(s);
      if (x && x + q.w > wide) {
        x = 0;
        y += high + 46;
        high = 0;
      }
      out.push({ x, y });
      x += q.w + 40;
      high = Math.max(high, q.h);
    }
    return out;
  }
  const steps = (bases) => bases.map((s, i) => ({ x: (i % 12) * 56 + Math.floor(i / 12) * 760, y: (i % 12) * (S.BAR + 8) }));
  function stagger(app) {
    arrange(app, 'Stagger', steps);
    const shown = app.doc.shown();
    app.doc.change(
      'Stagger',
      (tx) => {
        let z = 0;
        for (const b of inOrder(app).filter((s) => !S.base(shown, s))) for (const q of S.stack(shown, b)) tx.patch('sheets', q.id, { z: ++z });
      },
      { undo: false }
    );
  }
  function step(app, by) {
    const list = inOrder(app),
      i = list.findIndex((s) => s.id === app.session.get().sheet);
    if (list.length) go(app, list[(i + by + list.length) % list.length].id);
  }

  const has = (app) => !!app.sheet(),
    some = (app) => app.doc.shown().length > 1;
  const list = [
    [
      'sheet.new',
      'New sheet',
      'sheet-new',
      'Puts an empty sheet on the table, with the next letter. Draw on it, or say what it is.',
      (app) => add(app, 'New sheet', { number: V.numbers.next(used(app)) }),
      { keys: ['N'], short: 'Sheet' },
    ],
    ['sheet.newplan', 'New plan', 'plan', 'A sheet that looks down on the model from above.', addPlan],
    [
      'sheet.newview',
      'New 3-D view',
      'view',
      'A sheet that shows the model in 3-D. Drag on it to turn it.',
      (app) => add(app, 'New 3-D view', { kind: 'view', name: '3-D view' }),
    ],
    ['sheet.name', 'Name', 'text', 'Changes the number and the name of the sheet.', rename, { on: HERE, when: has, rank: 60 }],
    [
      'sheet.fold',
      'Fold',
      'fold',
      'Shows only the name of the sheet. Press again to open it.',
      (app) => {
        const s = app.sheet();
        app.setSheet(s.folded ? 'Unfold' : 'Fold', s, { folded: s.folded ? null : true });
      },
      { on: HERE, when: has, active: (app) => has(app) && !!app.sheet().folded, rank: 61 },
    ],
    [
      'sheet.foldothers',
      'Fold the others',
      'fold-others',
      'Folds every sheet but the one in use, and what lies with it.',
      foldOthers,
      { when: (app) => has(app) && some(app) },
    ],
    [
      'sheet.unfoldall',
      'Unfold all',
      'fold-others',
      'Opens every folded sheet.',
      (app) =>
        app.doc.change('Unfold all', (tx) => {
          for (const s of app.doc.shown()) if (s.folded) tx.patch('sheets', s.id, { folded: null });
        }),
      { when: (app) => app.doc.shown().some((s) => s.folded) },
    ],
    [
      'sheet.duplicate',
      'Duplicate',
      'copy',
      'A copy of the sheet, with everything drawn on it. The two are separate from then on.',
      duplicate,
      { on: ['sheet', 'view'], when: (app) => has(app) && !app.sheet().set, rank: 62 },
    ],
    ['sheet.archive', 'Archive', 'archive', 'Takes the sheet off the table and keeps it. Bring it back from the Sheets panel.', archive, { on: HERE, when: has, rank: 63 }],
    [
      'sheet.restore',
      'Bring back',
      'restore',
      'Puts an archived sheet back on the table, with its drawing.',
      restore,
      { when: (app) => app.doc.sheets().some((s) => s.archived), needs: 'Nothing is archived.' },
    ],
    [
      'sheet.delete',
      'Delete the sheet',
      'delete',
      'Deletes the sheet with its lines, words, pictures and recordings. It asks first.',
      remove,
      { on: HERE, when: has, rank: 90, short: 'Delete' },
    ],
    ['sheet.spread', 'Spread', 'spread', 'Lays all the sheets side by side, in the order of their numbers.', (app) => arrange(app, 'Spread', rows), { when: some }],
    ['sheet.stagger', 'Stagger', 'stagger', 'Lays all the sheets overlapping, so that each name shows.', stagger, { when: some }],
    [
      'sheet.next',
      'Next sheet',
      'right',
      'Goes to the sheet after this one, by number.',
      (app) => step(app, 1),
      { keys: [']'], repeats: true, when: some, phone: true, short: 'Next' },
    ],
    [
      'sheet.previous',
      'Sheet before',
      'left',
      'Goes to the sheet before this one, by number.',
      (app) => step(app, -1),
      { keys: ['['], repeats: true, when: some, phone: true, short: 'Before' },
    ],
  ];
  for (const [id, name, icon, help, run, more] of list) V.command(Object.assign({ id, name, icon, help, run, group: 'sheet' }, more));

  V.sheetWork = {
    go,
    inOrder,
    byNumber,
    setNumber,
    add,
    askSoon: () => {
      askAgain = 0;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
