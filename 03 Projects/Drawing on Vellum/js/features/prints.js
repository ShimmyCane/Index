/* Drawing on Vellum: print sets. A PDF becomes one or more stacks of pages on the table. The pages can be turned, drawn
   on (trace is laid over the page that is up), snipped and pulled out. The rules are in board/pages.js, and reading a
   PDF is in board/pdf.js. A page's three pictures are media records, <page>-t, <page>-s and <page>. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const P = V.pages, S = V.sheets;
  const MISSING = 'This page is not on this device yet. Try again when you are online.';
  // The print set in use: the sheet in use, or what it lies on.
  function setOf(app) {
    const s = app.sheet(), at = s && (s.set ? s : S.base(app.doc.sheets(), s));
    return at && at.set ? at : null;
  }
  const at = (set) => set.set.at || 0;
  const has = (app) => (t) => app.doc.items(t.id).length > 0;
  const many = (app) => { const s = setOf(app); return !!s && s.set.pages.length > 1; };
  const numbers = (app) => app.doc.sheets().map((s) => s.number).filter(Boolean);
  const topOf = (app) => S.topZ(app.doc.shown()) + 1;
  // The three pictures of a page as media records, in a change.
  const store = (app, tx, sheet, id, files) => files.forEach(([end, blob]) => app.data.media.put(blob, { id: id + end, sheet, kind: 'page', tx }));

  // ---------- turning pages, and the trace over one ----------------------------------------------------------
  function flip(app, n) {
    const set = setOf(app), onTrace = app.sheet() !== set, turned = P.turn(app.doc.sheets(), set, n);
    if (!turned.length) return;
    app.doc.change('Turn the page', (tx) => turned.forEach(([id, f]) => tx.patch('sheets', id, f)), { undo: false });
    const now = app.doc.sheet(set.id), t = P.tracesOf(app.doc.sheets(), now, S.pageOf(now).id)[0];
    app.session.set({ sheet: onTrace && t ? t.id : set.id, items: [] });
  }
  // The trace of the page that is up: the one there is, or a new one laid over the set.
  function trace(app, set) {
    const page = S.pageOf(set), had = P.tracesOf(app.doc.sheets(), set, page.id)[0];
    if (had) return had;
    const used = numbers(app), mine = P.traceNumber(set.number, at(set) + 1), id = V.uid('s');
    const s = S.make({ id, kind: 'sketch', number: used.includes(mine) ? V.numbers.next(used) : mine, name: `Trace over page ${at(set) + 1}`, paper: 'trace', x: set.x, y: set.y, w: set.w, h: set.h,
      z: topOf(app), liesOn: set.id, page: page.id, opacity: 0.35, folded: !!set.folded, window: set.window, placed: true });
    app.doc.change('Lay trace over the page', (tx) => tx.put('sheets', s), { undo: false });      // the line that asked for it is what Undo takes back
    return app.doc.sheet(id);
  }
  // Drawing on a page draws on its trace.
  function onto(app, sheet, p, tool, down) {
    if (!sheet.set || !['draw', 'draft'].includes(tool.group)) return null;
    const t = down ? trace(app, sheet) : P.tracesOf(app.doc.sheets(), sheet, S.pageOf(sheet).id)[0];
    return { sheet: t || sheet };
  }
  // A new scale keeps the lines where they are on the page.
  function scale(app, k) {
    const set = setOf(app), page = S.pageOf(set), by = k / (page.k || 1);
    if (!(k > 0) || by === 1) return;
    const pages = set.set.pages.map((q) => (q.id === page.id ? Object.assign({}, q, { k }) : q)), window = P.windowOf(pages[at(set)], set.w / set.h);
    app.doc.change('Scale of the page', (tx) => {
      tx.patch('sheets', set.id, { set: Object.assign({}, set.set, { pages }), window });
      for (const t of P.tracesOf(app.doc.sheets(), set, page.id)) {
        tx.patch('sheets', t.id, { window });
        for (const it of tx.items(t.id)) tx.put('items', V.items.transform(it, { k: by }));
      }
    });
  }

  // ---------- lifting off: a page, or a box of it ---------------------------------------------------------------
  function place(app, set, w, h) { return S.freeSpot(app.doc.shown(), { w, h, x: set.x + set.w + 60, y: set.y, across: 2 }); }
  // A copy of the page under a sheet of its own, at its scale.
  async function pull(app) {
    const set = setOf(app), page = S.pageOf(set), n = at(set) + 1, blob = await app.data.media.get(page.id);
    if (!blob) { app.toast(MISSING); return; }
    const box = P.boxOf(page), id = V.uid('s'), name = `${set.set.name}, page ${n}`.slice(0, 80), media = V.uid('m');
    app.doc.change('Pull the page', (tx) => {
      app.data.media.put(blob, { id: media, sheet: id, kind: 'picture', name, tx });
      tx.put('sheets', S.make(Object.assign({ id, kind: 'sketch', number: V.numbers.next(numbers(app)), name, w: set.w, h: set.h, z: topOf(app), window: set.window, placed: true }, place(app, set, set.w, set.h))));
      tx.put('items', { id: V.uid('i'), sheet: id, kind: 'picture', media, name, u: 0, v: 0, w: box.w, h: box.h, opacity: 1, z: 1 });
    });
    app.session.set({ sheet: id, items: [] });
    app.board.fit([app.doc.sheet(id)], { ease: true });
    app.toast(`Page ${n} is on sheet ${app.doc.sheet(id).number}, under your lines.`);
  }
  // A one-page set of its own, as sharp as the page was kept, with a red box on the page to say where it was.
  async function snip(app, set, box) {
    const page = S.pageOf(set), n = at(set) + 1, blob = await app.data.media.get(page.id);
    if (!blob) { app.toast(MISSING); return; }
    const files = await V.pdf.three(await V.pdf.cut(blob, box)), id = V.uid('s'), leaf = V.uid('p');
    const [, , w, h] = box, made = { id: leaf, w: P.r3(w * page.w), h: P.r3(h * page.h) };
    if (page.k) made.k = page.k;
    const count = app.doc.sheets().filter((t) => t.snip && t.snip.from === set.id).length + 1;
    const across = Math.round(Math.min(760, Math.max(280, w * set.w * 1.6))), down = Math.round(Math.max(S.LEAST.h, across * made.h / made.w));
    app.doc.change('Snip a detail', (tx) => {
      store(app, tx, id, leaf, files);
      tx.put('sheets', S.make(Object.assign({ id, kind: 'prints', number: V.numbers.next(numbers(app)), w: across, h: down, z: topOf(app), window: P.windowOf(made, across / down),
        set: { name: `${set.set.name.slice(0, 40)}, page ${n}, detail ${count}`, at: 0, pages: [made] }, snip: { from: set.id, page: page.id, box } }, place(app, set, across, down))));
    });
    app.toast(`Detail ${count} is on sheet ${app.doc.sheet(id).number}. Drag another box, or press Snip again to stop.`);
  }
  const snipping = (app) => app.session.get().mode === 'snip';
  const show = (app, box) => app.board.mark(box && ((c, how) => {
    const set = app.doc.sheet(box.set), a = how.toScreen(set, ...box.a), b = how.toScreen(set, ...box.b), r = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
    c.fillStyle = 'rgba(200, 70, 44, .1)'; c.strokeStyle = '#c8462c'; c.lineWidth = 2; c.setLineDash([8, 5]);
    c.fillRect(...r); c.strokeRect(...r);
  }), 'snip');
  const box = {                                        // the gesture that marks a box, with any pointer
    move(g) { show(g.app, { set: g.sheet.id, a: g.first, b: g.p }); },
    up(g) {
      const at01 = P.snipBox(S.pageOf(g.sheet), g.first, g.p);
      show(g.app, null);
      if (g.moved && at01) snip(g.app, g.sheet, at01).catch(g.app.fail);
    },
    cancel(g) { show(g.app, null); },
  };
  function grab(app, p, what) {
    if (!snipping(app) || !what.sheet || what.part !== 'body') return null;
    const set = what.sheet.set ? what.sheet : S.base(app.doc.sheets(), what.sheet);
    return set && set.set && !set.folded ? { sheet: set, tool: box } : null;
  }

  // ---------- bringing a PDF in ------------------------------------------------------------------------------------
  let reading = null;                                // { stop } while one is read
  // A small box over the foot of the table: how far it has come, and a way out.
  function progress(app, name) {
    const h = app.ui.el, said = h('p', { role: 'status' }, `Opening ${name}`), bar = h('progress', { max: 1, value: 0, 'aria-label': 'Pages read' });
    const box2 = h('section', { class: 'reading', 'aria-label': 'Reading a PDF' }, h('div', null, said, bar), h('button', { class: 'btn', click: () => { reading.stop = true; said.textContent = 'Stopping'; } }, 'Cancel'));
    document.querySelector('#over').append(box2);
    return { say(n, of) { said.textContent = `Reading page ${n} of ${of}`; bar.max = of; bar.value = n - 1; }, end: () => box2.remove() };
  }
  function lay(app, name, leaves) {
    const list = app.doc.shown(), frame = P.frameFor(leaves[0].page), low = Math.max(0, ...list.map((s) => s.y + S.size(s).h)), left = list.length ? Math.min(...list.map((s) => s.x)) : 0, id = V.uid('s');
    const spot = S.freeSpot(list, Object.assign({ x: left, y: list.length ? low + 60 : 0, across: 4 }, frame));
    app.doc.change('Import prints', (tx) => {
      leaves.forEach((q) => store(app, tx, id, q.page.id, q.files));
      tx.put('sheets', S.make(Object.assign({ id, kind: 'prints', number: V.numbers.next(numbers(app)), z: topOf(app), set: { name, at: 0, pages: leaves.map((q) => q.page) }, window: P.windowOf(leaves[0].page, frame.w / frame.h) }, frame, spot)));
    });
    return id;
  }
  async function read(app, file, tell) {
    const project = app.doc.project().id, stopped = () => reading.stop || !app.doc.project() || app.doc.project().id !== project;
    const title = (file.name || 'Prints').replace(/\.pdf$/i, '').slice(0, 60), pdf = await V.pdf.open(file, app.fail), count = Math.min(pdf.count, P.MOST), made = [];
    try {
      for (const [a, b] of P.parts(count)) {
        const leaves = [];
        for (let n = a; n <= b; n++) {
          if (stopped()) return { made, count, stopped: true, all: pdf.count };
          tell.say(n, count);
          const got = await pdf.page(n);
          leaves.push({ page: { id: V.uid('p'), w: got.w, h: got.h }, files: await V.pdf.three(got.canvas) });
        }
        if (stopped()) return { made, count, stopped: true, all: pdf.count };
        made.push(lay(app, count > P.PART ? `${title}, pages ${a} to ${b}` : title, leaves));      // on the table now: a later failure leaves it there
        if (made.length === 1) { app.session.set({ sheet: made[0], items: [] }); app.board.fit([app.doc.sheet(made[0])], { ease: true }); }
        await pdf.tidy();
      }
    } finally { pdf.close(); }
    return { made, count, all: pdf.count };
  }
  function outcome({ made, count, stopped, all }) {
    if (stopped) return made.length ? `Stopped. ${made.length === 1 ? 'The stack' : `The ${made.length} stacks`} already read ${made.length === 1 ? 'is' : 'are'} on the table.` : 'Stopped. Nothing was added.';
    const pages = count === 1 ? 'One page is' : `${count} pages are`, stacks = made.length > 1 ? `, in ${made.length} stacks` : '';
    return all > count ? `This PDF has ${all} pages. The first ${count} were read${stacks}.` : `${pages} on the table${stacks}. Draw on a page and trace is laid over it.`;
  }
  // file: a File, or nothing to ask for one. Gives the sheets made.
  async function bring(app, file) {
    if (reading) { app.toast('One PDF is still being read.'); return []; }
    const f = file instanceof Blob ? file : (await app.ui.pickFile({ accept: 'application/pdf,.pdf' }))[0];
    if (!f || reading) return [];
    reading = { stop: false };
    const tell = progress(app, f.name || 'the PDF');
    try {
      const got = await read(app, f, tell);
      app.toast(outcome(got));
      return got.made;
    } finally { reading = null; tell.end(); }
  }
  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
  function start(app) {
    root.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file')) e.preventDefault(); });
    root.addEventListener('drop', async (e) => {
      const list = e.dataTransfer ? [...e.dataTransfer.files].filter(isPdf) : [];
      if (!list.length) return;
      e.preventDefault();
      app.usage.count('prints.import');
      try { for (const f of list) await bring(app, f); } catch (err) { app.fail(err); }
    });
    app.session.on('change', ({ now }) => { if (now.mode === 'snip' && now.sheet && !setOf(app)) app.session.set({ mode: null }); });
  }

  // ---------- what can be asked for -------------------------------------------------------------------------------------
  function pageOptions(app) {
    const set = setOf(app), { pages } = set.set, marks = P.traced(app.doc.sheets(), set, has(app)), last = pages.length;
    if (last < 2) return [];
    return [
      { kind: 'slider', id: 'prints.at', name: 'Page', min: 1, max: last, value: at(set) + 1, marks, show: (v) => `${v} of ${last}`, set: (v) => flip(app, v - 1) },
      { kind: 'choice', id: 'prints.which', name: 'Go to', value: at(set) + 1, choices: pages.map((q, i) => (marks.includes(i + 1) ? { id: i + 1, name: `Page ${i + 1}`, say: 'Has lines on trace', mark: true } : { id: i + 1, name: `Page ${i + 1}` })), set: (v) => flip(app, v - 1) },
    ];
  }
  const scaleOption = (app) => [{ kind: 'choice', id: 'prints.k', name: 'Scale of this page', value: S.pageOf(setOf(app)).k || 1, choices: P.SCALES.map(([id, name]) => ({ id, name })), set: (v) => scale(app, Number(v)) }];
  const on = ['prints', 'stack'], some = (app) => !!setOf(app);
  const list = [
    ['back', 'Page before', 'left', 'Turns back one page. Lines on trace stay with their page.', (app) => flip(app, at(setOf(app)) - 1), { rank: 1, short: 'Before', keys: ['PageUp'], repeats: true, phone: true, when: (app) => many(app) && at(setOf(app)) > 0 }],
    ['next', 'Next page', 'right', 'Turns to the next page. Lines on trace stay with their page.', (app) => flip(app, at(setOf(app)) + 1),
      { rank: 2, short: 'Next', keys: ['PageDown'], repeats: true, phone: true, when: (app) => many(app) && at(setOf(app)) < setOf(app).set.pages.length - 1 }],
    ['page', 'Go to a page', 'page', 'Slides through the pages, or goes to one from a list. A red mark shows a page that has lines on it.', undefined, { rank: 3, short: 'Page', phone: true, when: many, options: pageOptions }],
    ['trace', 'Trace over this page', 'trace', 'Lays trace over the page, ready to draw on. Drawing on a page does this by itself.', (app) => app.session.set({ sheet: trace(app, setOf(app)).id, items: [] }), { rank: 4, short: 'Trace', when: (app) => some(app) && app.sheet() === setOf(app) }],
    ['snip', 'Snip a detail', 'snip', 'Drag a box round a detail: it is lifted onto the table on its own, and a red box shows where it was. Press it again when you are done.',
      (app) => app.session.set({ mode: snipping(app) ? null : 'snip' }), { rank: 5, short: 'Snip', active: snipping, when: some }],
    ['pull', 'Pull the page out', 'lift', 'Puts a copy of this page on a sheet of its own, under your lines.', pull, { rank: 6, short: 'Pull', when: some }],
    ['scale', 'Scale of the page', 'scale', 'Says what scale the page was drawn at, so lengths read true. Lines already on it stay where they are.', undefined, { rank: 7, short: 'Scale', when: some, options: scaleOption }],
  ];
  for (const [id, name, icon, help, run, more] of list) V.command(Object.assign({ id: `prints.${id}`, name, icon, help, run, group: 'print', on }, more));
  V.command({ id: 'prints.import', name: 'Import a PDF', short: 'PDF', icon: 'prints', group: 'print', help: 'Puts the pages of a PDF on the table, in stacks of ten. You can also drag a PDF onto the page.', run: bring });
  V.prints = { bring, flip, trace, scale, snip, setOf };
  V.feature({ id: 'prints', start, onto, grab });
})(window);
