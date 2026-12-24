/* Drawing on Vellum: the 3-D views: a new one, the version it shows, its angle, and the model saved as a file.
   How high it is cut is in features/sections.js. A view follows the latest version unless it was stepped back or pinned:
   then the sheet says which one. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const viewOf = (app) => {
    const s = app.sheet();
    return s && s.kind === 'view' ? s : null;
  };
  const latest = (app) => V.revision(app.doc.all('ops'));
  const shown = (app, s) => (Number.isFinite(s.version) ? Math.min(s.version, latest(app)) : latest(app));
  // The fields for one version back or on. A pinned view keeps its pin; another that reaches the latest follows it again.
  function stepped(s, by, last) {
    const now = Number.isFinite(s.version) ? Math.min(s.version, last) : last,
      to = Math.min(Math.max(now + by, 0), last);
    return { version: to === last && !s.pinned ? null : to, pinned: s.pinned || null };
  }
  const patch = (app, name, fields, how) => app.doc.change(name, (tx) => tx.patch('sheets', viewOf(app).id, fields), how);

  function make(app) {
    const list = app.doc.shown(),
      near = app.sheet(),
      id = V.uid('s'),
      at = V.sheets.freeSpot(list, near ? { x: near.x, y: near.y } : {});
    app.doc.change('New 3-D view', (tx) =>
      tx.put('sheets', V.sheets.make(Object.assign({ id, kind: 'view', name: '3-D view', z: V.sheets.topZ(list) + 1 }, at))),
    );
    app.session.set({ sheet: id, items: [] });
    app.board.fit([app.doc.sheet(id)], { ease: true });
  }
  // The angles worth a name: [id, name, theta, phi].
  const ANGLES = V.orbit.ANGLES;
  function angle(app, id) {
    const a = ANGLES.find((q) => q[0] === id),
      s = viewOf(app);
    if (!a || !s) return;
    const now = V.orbit.whole(s.camera, V.orbit.middle(app.model(s.version).model.parts).span);
    patch(app, 'Turn the view', { camera: V.orbit.kept(Object.assign({}, now, { theta: a[2], phi: a[3] })) }, { undo: false });
  }
  function save(app, kind) {
    const s = viewOf(app),
      version = shown(app, s),
      { parts } = app.model(version).model,
      E = V.export3d,
      name = (app.doc.project() || {}).name || 'model';
    if (!parts.length) {
      app.toast('There is nothing built yet to save.');
      return Promise.resolve();
    }
    const give = (body, type) => {
      const url = URL.createObjectURL(new Blob([body], { type })),
        a = app.ui.el('a', { href: url, download: E.fileName(name, version, kind), class: 'away' });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      app.toast(`Version ${version} is saved as ${kind.toUpperCase()}.`);
    };
    if (kind === 'json') {
      give(E.json(parts, { project: name, version }), 'application/json');
      return Promise.resolve();
    }
    return V.solid.read().then(() => {
      const list = V.solid.triangles(parts);
      if (kind === 'dxf') give(E.dxf(list), 'application/dxf');
      else give(E.glb(list), 'model/gltf-binary');
    });
  }

  const is = (app) => !!viewOf(app),
    free = (app) => is(app) && !viewOf(app).locked;
  const angles = (app) => [
    {
      kind: 'choice',
      id: 'view.from',
      name: 'Look from',
      value: null,
      choices: ANGLES.map(([id, name]) => ({ id, name })),
      set: (v) => angle(app, v),
    },
  ];
  const files = (app) =>
    [
      ['dxf', 'DXF, for CAD'],
      ['glb', 'GLB, for most 3-D programs'],
      ['json', 'JSON, the parts as text'],
    ].map(([id, name]) => ({ kind: 'button', id: `view.${id}`, name, icon: 'download', run: () => save(app, id) }));
  const list = [
    [
      'back',
      'Version before',
      'left',
      'Shows the model one version earlier in this view. Nothing is changed.',
      (app) => patch(app, 'Version before', stepped(viewOf(app), -1, latest(app)), { undo: false }),
      { rank: 1, short: 'Before', repeats: true, when: (app) => is(app) && shown(app, viewOf(app)) > 0 },
    ],
    [
      'next',
      'Next version',
      'right',
      'Shows the model one version later. At the last one, the view follows the model again.',
      (app) => patch(app, 'Next version', stepped(viewOf(app), 1, latest(app)), { undo: false }),
      { rank: 2, short: 'Next', repeats: true, when: (app) => is(app) && shown(app, viewOf(app)) < latest(app) },
    ],
    [
      'pin',
      'Pin this version',
      'pin',
      'Keeps this view on the version it shows, whatever is accepted later. Press it again to follow the latest.',
      (app) => {
        const s = viewOf(app);
        patch(
          app,
          s.pinned ? 'Unpin the version' : 'Pin the version',
          s.pinned ? { version: null, pinned: null } : { version: shown(app, s), pinned: true },
        );
      },
      { rank: 3, short: 'Pin', when: is, active: (app) => is(app) && !!viewOf(app).pinned },
    ],
    [
      'angle',
      'Look from',
      'turn',
      'Turns the view to look from the front, a side, the top or a corner. You can also drag the view to turn it.',
      undefined,
      { rank: 4, short: 'Angle', when: free, options: angles },
    ],
    [
      'reset',
      'Whole model',
      'fit',
      'Brings the whole model back to the middle of the view.',
      (app) => patch(app, 'Whole model', { camera: null }, { undo: false }),
      { rank: 5, short: 'Whole', phone: true, when: (app) => free(app) && !!viewOf(app).camera },
    ],
    [
      'save',
      'Save the model',
      'download',
      'Saves the model this view shows as a file: DXF, GLB or JSON.',
      undefined,
      { rank: 7, short: 'Save', when: is, options: files },
    ],
  ];
  for (const [id, name, icon, help, run, more] of list)
    V.command(Object.assign({ id: `view.${id}`, name, icon, help, run, group: 'model', on: ['view'] }, more));
  V.command({
    id: 'view.new',
    name: 'New 3-D view',
    short: '3-D view',
    icon: 'view',
    group: 'model',
    help: 'Puts another 3-D view of the model on the table, with its own angle and version.',
    run: make,
  });
  V.view3d = { stepped, save };
})(window);
