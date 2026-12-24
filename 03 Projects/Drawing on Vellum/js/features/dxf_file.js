/* Drawing on Vellum: a drawing saved for a CAD program, one sheet or its whole stack. The file is written in core/dxf.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), S = V.sheets, KEY = 'dxf.version';
  const able = (s) => !!s && S.isDrawing(s) && !!s.window, stackOf = (app) => S.stack(app.doc.sheets(), app.sheet()).filter(able);
  function contents(app, s) {
    const items = (s.copyOf ? app.doc.items(s.copyOf) : []).concat(app.doc.items(s.id));
    return { sheet: s, items, shapes: s.model && V.views.viewOf(s) ? V.views.shapes(app.model(s.version).model, s) : [],
      bubbles: V.lens.on(app.doc.sheets(), s).map(({ sheet: d, lens: l }) => ({ u: l.u, v: l.v, rx: l.rx, ry: l.ry, text: d.number || d.name || '' })) };
  }
  function save(app, list) {
    const s = list[0], version = app.ui.pref(KEY, '2000'), { text, left } = V.dxf.write({ sheets: list.map((q) => contents(app, q)), version });
    const name = [app.doc.project().name, s.number, list.length > 1 ? 'stack' : s.name].filter(Boolean).join(' ').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g,
      ' ').trim().slice(0, 80);
    V.giveFile(app, new Blob([text], { type: 'application/dxf' }), `${name || 'Drawing'}.dxf`);
    app.toast(`Saved for CAD, in inches at full size.${left ? ` ${left === 1 ? 'A picture is' : `${left} pictures are`} not in it.` : ''}`);
  }
  V.command({
    id: 'file.dxf', name: 'Save as DXF', short: 'DXF', icon: 'download', group: 'file', on: ['sheet'], rank: 85, when: (app) => able(app.sheet()),
    help: 'Saves the sheet for AutoCAD, Rhino, SketchUp and others: real lines, arcs and words, in inches at full size, on named layers.',
    options(app) {
      const s = app.sheet(), stack = stackOf(app);
      return [
        { kind: 'choice', id: 'dxfversion', name: 'For', value: app.ui.pref(KEY, '2000'), choices: [{ id: '2000', name: 'Most programs' }, { id: '12', name: 'Older ones' }],
          set: (v) => app.ui.keep(KEY, v) },
        { kind: 'button', id: 'dxfsheet', name: `Save ${S.title(s)}`, icon: 'download', run: () => save(app, [app.sheet()]) },
      ].concat(stack.length > 1 ? [{ kind: 'button', id: 'dxfstack', name: `Save all ${stack.length} in its stack`, icon: 'stack', run: () => save(app, stackOf(app)) }] : []);
    },
  });
  V.dxf.contents = contents;
})(window);
