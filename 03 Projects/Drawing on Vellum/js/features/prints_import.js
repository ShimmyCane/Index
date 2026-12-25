/* Drawing on Vellum: bringing a PDF in. It is read a page at a time (board/pdf.js) and laid on the table in stacks of ten,
   each one as soon as it is read. Cancel stops it; the stacks already laid stay. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const P = V.pages,
    S = V.sheets,
    { store, topOf, numbers } = V.prints;

  // ---------- bringing a PDF in ------------------------------------------------------------------------------------
  let reading = null; // { stop } while one is read
  // A small box over the foot of the table: how far it has come, and a way out.
  function progress(app, name) {
    const h = app.ui.el,
      said = h('p', { role: 'status' }, `Opening ${name}`),
      bar = h('progress', { max: 1, value: 0, 'aria-label': 'Pages read' });
    const box2 = h(
      'section',
      { class: 'reading', 'aria-label': 'Reading a PDF' },
      h('div', null, said, bar),
      h(
        'button',
        {
          class: 'btn',
          click: () => {
            reading.stop = true;
            said.textContent = 'Stopping';
          },
        },
        'Cancel',
      ),
    );
    document.querySelector('#over').append(box2);
    return {
      say(n, of) {
        said.textContent = `Reading page ${n} of ${of}`;
        bar.max = of;
        bar.value = n - 1;
      },
      end: () => box2.remove(),
    };
  }
  function lay(app, name, leaves) {
    const list = app.doc.shown(),
      frame = P.frameFor(leaves[0].page),
      low = Math.max(0, ...list.map((s) => s.y + S.size(s).h)),
      left = list.length ? Math.min(...list.map((s) => s.x)) : 0,
      id = V.uid('s');
    const spot = S.freeSpot(list, Object.assign({ x: left, y: list.length ? low + 60 : 0, across: 4 }, frame));
    app.doc.change('Import prints', (tx) => {
      leaves.forEach((q) => store(app, tx, id, q.page.id, q.files));
      tx.put(
        'sheets',
        S.make(
          Object.assign(
            {
              id,
              kind: 'prints',
              number: V.numbers.next(numbers(app)),
              z: topOf(app),
              set: { name, at: 0, pages: leaves.map((q) => q.page) },
              window: P.windowOf(leaves[0].page, frame.w / frame.h),
            },
            frame,
            spot,
          ),
        ),
      );
    });
    return id;
  }
  async function read(app, file, tell) {
    const project = app.doc.project().id,
      stopped = () => reading.stop || !app.doc.project() || app.doc.project().id !== project;
    const title = (file.name || 'Prints').replace(/\.pdf$/i, '').slice(0, 60),
      pdf = await V.pdf.open(file, app.fail),
      count = Math.min(pdf.count, P.MOST),
      made = [];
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
        made.push(lay(app, count > P.PART ? `${title}, pages ${a} to ${b}` : title, leaves)); // on the table now: a later failure leaves it there
        if (made.length === 1) {
          app.session.set({ sheet: made[0], items: [] });
          app.board.fit([app.doc.sheet(made[0])], { ease: true });
        }
        await pdf.tidy();
      }
    } finally {
      pdf.close();
    }
    return { made, count, all: pdf.count };
  }
  function outcome({ made, count, stopped, all }) {
    if (stopped)
      return made.length
        ? `Stopped. ${made.length === 1 ? 'The stack' : `The ${made.length} stacks`} already read ${made.length === 1 ? 'is' : 'are'} on the table.`
        : 'Stopped. Nothing was added.';
    const pages = count === 1 ? 'One page is' : `${count} pages are`,
      stacks = made.length > 1 ? `, in ${made.length} stacks` : '';
    return all > count
      ? `This PDF has ${all} pages. The first ${count} were read${stacks}.`
      : `${pages} on the table${stacks}. Draw on a page and trace is laid over it.`;
  }
  // file: a File, or nothing to ask for one. Gives the sheets made.
  async function bring(app, file) {
    if (reading) {
      app.toast('One PDF is still being read.');
      return [];
    }
    const f = file instanceof Blob ? file : (await app.ui.pickFile({ accept: 'application/pdf,.pdf' }))[0];
    if (!f || reading) return [];
    reading = { stop: false };
    const tell = progress(app, f.name || 'the PDF');
    try {
      const got = await read(app, f, tell);
      app.toast(outcome(got));
      return got.made;
    } finally {
      reading = null;
      tell.end();
    }
  }
  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
  function start(app) {
    root.addEventListener('dragover', (e) => {
      if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file')) e.preventDefault();
    });
    root.addEventListener('drop', async (e) => {
      const list = e.dataTransfer ? [...e.dataTransfer.files].filter(isPdf) : [];
      if (!list.length) return;
      e.preventDefault();
      app.usage.count('prints.import');
      try {
        for (const f of list) await bring(app, f);
      } catch (err) {
        app.fail(err);
      }
    });
  }

  V.command({
    id: 'prints.import',
    name: 'Import a PDF',
    short: 'PDF',
    icon: 'prints',
    group: 'print',
    help: 'Puts the pages of a PDF on the table, in stacks of ten. You can also drag a PDF onto the page.',
    run: bring,
  });
  V.prints.bring = bring;
  V.feature({ id: 'prints_import', start });
})(window);
