/* Drawing on Vellum: what an empty table says. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.feature({
    id: 'empty',
    start(app) {
      const h = app.ui.el,
        press = h('button', { class: 'btn main', click: () => app.run('sheet.new') }, app.ui.icon('sheet-new'), 'New sheet'),
        card = h('div', { class: 'bare-table', hidden: true }, h('p', null, 'Nothing is on the table.'), press);
      app.board.el.append(card);
      const look = () => {
        card.hidden = app.doc.shown().length > 0;
      };
      app.doc.on('open', look);
      app.doc.on('change', look);
      look();
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
