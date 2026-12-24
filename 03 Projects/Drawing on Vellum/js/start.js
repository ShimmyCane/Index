/* Drawing on Vellum: puts the parts together and opens the last project. Nothing else belongs here. */
(function () {
  'use strict';
  const V = window.VL;
  const app = V.createApp();
  window.addEventListener('error', (e) => app.fail(e.error || new Error(e.message)));
  window.addEventListener('unhandledrejection', (e) => app.fail(e.reason));
  async function start() {
    app.ui = V.createUI(app);
    app.data = V.createData(app);
    app.board = V.createBoard(app);
    for (const f of V.commands.features()) if (f.start) f.start(app);
    app.ui.start();
    await app.data.start();                          // opens the last project, or the example
    window.vellum = app;                             // for the tests, and for a look from the console
    document.documentElement.dataset.ready = 'yes';
  }
  start().catch(app.fail);
})();
