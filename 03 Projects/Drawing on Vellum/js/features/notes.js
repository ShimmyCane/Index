/* Drawing on Vellum: notes for improvement. What should be better, written about the sheet in use; open ones and done ones. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 4000;
  function add(app, text, sheet) {
    const body = String(text || '')
      .trim()
      .slice(0, MOST);
    if (!body) return false;
    app.doc.change(
      'Add a note',
      (tx) => tx.put('notes', { id: V.uid('n'), sheet: sheet || undefined, body, status: 'new', at: new Date().toISOString(), build: V.BUILD }),
      { undo: false }
    );
    return true;
  }
  // The panel, with the box ready to type in. On a phone too.
  function open(app) {
    app.session.set({ panel: 'notes' });
    root.setTimeout(() => {
      const box = root.document.querySelector('#noteText');
      if (box) box.focus();
    }, 60);
  }
  const day = (n) => new Date(n.at || n.updated).toLocaleDateString([], { day: 'numeric', month: 'short' });

  const all = (app) => app.doc.all('notes').sort((a, b) => String(b.at || b.updated).localeCompare(String(a.at || a.updated)));
  const set = (app, n, status) => app.doc.change(status === 'done' ? 'Note done' : 'Note open', (tx) => tx.patch('notes', n.id, { status }), { undo: false });
  async function drop(app, n) {
    if (await app.ui.ask({ text: 'Delete this note?', yes: 'Delete', danger: true })) app.doc.change('Delete a note', (tx) => tx.remove('notes', n.id));
  }
  function row(app, n) {
    const { ui } = app,
      h = ui.el,
      s = n.sheet && app.doc.sheet(n.sheet),
      done = n.status === 'done';
    const tick = {
      class: 'tickbox',
      'aria-pressed': done,
      'aria-label': done ? 'Done. Press to open it again' : 'Open. Press when it is done',
      click: () => set(app, n, done ? 'new' : 'done'),
    };
    const where = s ? h('button', { class: 'linked', click: () => V.sheetWork.go(app, s.id) }, V.sheets.title(s)) : 'The project';
    const x = { class: 'small bare', 'aria-label': 'Delete this note', click: () => drop(app, n).catch(app.fail) };
    const words = h('div', null, h('p', null, n.body), h('small', null, where, ` · ${day(n)}`));
    return h('div', { class: `noted ${done ? 'done' : ''}` }, h('button', tick, done ? ui.icon('check') : null), words, h('button', x, ui.icon('close')));
  }
  function list(app) {
    const h = app.ui.el,
      notes = all(app),
      open1 = notes.filter((n) => n.status !== 'done'),
      done = notes.filter((n) => n.status === 'done');
    const head = open1.length ? h('h3', null, `Open (${open1.length})`) : h('p', { class: 'soft' }, 'No open notes in this project.');
    const kids = () => done.map((n) => row(app, n));
    return [head, ...open1.map((n) => row(app, n)), done.length ? app.ui.group({ id: 'n.done', name: 'Done', now: String(done.length), kids: kids() }) : null];
  }

  function panel(app, el) {
    const { ui } = app,
      h = ui.el,
      about = h('p', { class: 'soft' }),
      notes = h('div', { class: 'notes' });
    const box = h('textarea', { id: 'noteText', rows: 3, maxlength: MOST, 'aria-label': 'What should be better', placeholder: 'What should be better?' });
    const clear = V.drafts.box(box, 'note');
    const save = () => {
      const s = app.sheet();
      if (!add(app, box.value, s && s.id)) {
        box.focus();
        return;
      }
      clear();
      ui.toast('Noted.');
    };
    const paint = ui.live(
      notes,
      () => [all(app), app.doc.sheets().map((s) => [s.id, s.name, s.number])],
      () => list(app)
    );
    el.append(box, about, h('button', { class: 'btn main', click: save }, 'Add the note'), notes);
    return () => {
      const s = app.sheet();
      about.textContent = s ? `About ${V.sheets.title(s)}.` : 'About the project. Tap a sheet first to write about it.';
      paint();
    };
  }

  V.command({
    id: 'note.new',
    name: 'Note',
    icon: 'note',
    group: 'app',
    phone: true,
    run: open,
    active: (app) => app.session.get().panel === 'notes',
    help: 'Write down what should be better, about the sheet in use. Notes are for the next version of this page.',
  });
  V.feature({
    id: 'notes',
    panel: {
      icon: 'note',
      name: 'Notes for improvement',
      short: 'Notes',
      order: 70,
      make: panel,
      help: 'What should be better, about the sheet in use. Open ones and done ones.',
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
