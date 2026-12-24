/* Drawing on Vellum: moving about the table: all of it, closer, further, one sheet over the whole page, and sliding a
   drawing inside its frame. The board does the work; these are its buttons and keys. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const near = (a, b) => Math.abs(a.zoom / b.zoom - 1) < 0.01 && Math.abs(a.x - b.x) * a.zoom < 3 && Math.abs(a.y - b.y) * a.zoom < 3;
  let last = null; // where Fit went, to know when it is pressed again
  function fit(app) {
    const b = app.board;
    if (last && near(last, b.camera()) && !app.session.get().full) {
      last = null;
      b.fitTable({ ease: true });
      return;
    }
    b.fit(null, { ease: true });
    setTimeout(() => {
      last = app.session.get().full ? null : b.camera();
    }, 320); // once it has arrived
  }
  const isFull = (app) => !!app.session.get().full;
  const windowed = (app) => app.session.get().mode === 'window';
  const canSlide = (app) => {
    const s = app.sheet();
    return !!s && V.sheets.isDrawing(s) && !s.locked && !s.page && !s.folded;
  };
  const list = [
    ['fit', 'Fit', 'fit', 'Shows every sheet. Press it again to see the whole table.', fit, { keys: ['F'], phone: true }],
    [
      'in',
      'Come closer',
      'zoom-in',
      'Comes closer to the middle of the page.',
      (app) => app.board.zoomBy(1.35, null, { ease: true }),
      { keys: ['+', '='], phone: true, repeats: true },
    ],
    [
      'out',
      'Step back',
      'zoom-out',
      'Shows more of the table.',
      (app) => app.board.zoomBy(1 / 1.35, null, { ease: true }),
      { keys: ['-'], phone: true, repeats: true },
    ],
    [
      'sheet',
      'Go to this sheet',
      'find',
      'Brings the sheet in use to the middle, as large as it fits.',
      (app) => app.board.fit([app.sheet()], { ease: true }),
      { keys: ['Z'], phone: true, when: (app) => !!app.sheet() },
    ],
    [
      'full',
      'Full screen',
      'full',
      'Shows this sheet over the whole page, with the sheets laid on it. Press it again to go back.',
      (app) => app.board.full(isFull(app) ? null : app.sheet()),
      {
        keys: ['Shift+F'],
        phone: true,
        on: ['sheet'],
        rank: 20,
        short: 'Full',
        active: isFull,
        when: (app) => isFull(app) || (!!app.sheet() && !app.sheet().folded),
      },
    ],
    [
      'window',
      'Slide in its frame',
      'window',
      'Slides and zooms the drawing inside its frame: drag it, or use two fingers. Press it again when it is right. Shift and the mouse wheel zoom it at any time.',
      (app) => app.session.set({ mode: windowed(app) ? null : 'window' }),
      { on: ['sheet'], rank: 40, short: 'Slide', active: windowed, when: canSlide },
    ],
  ];
  for (const [id, name, icon, help, run, more] of list) V.command(Object.assign({ id: `look.${id}`, name, icon, help, run, group: 'look' }, more));

  // Escape ends what the board was asked to do (slide a drawing, snip) before anything else. Another sheet ends the sliding.
  V.feature({
    id: 'look',
    start(app) {
      root.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape' && app.session.get().mode && !app.ui.busy()) {
            e.preventDefault();
            app.session.set({ mode: null });
          }
        },
        true,
      );
      app.session.on('change', ({ now, was }) => {
        if (now.sheet !== was.sheet && now.mode === 'window') app.session.set({ mode: null });
      });
    },
  });
})(window);
