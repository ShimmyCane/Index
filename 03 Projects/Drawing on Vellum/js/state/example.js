/* Drawing on Vellum: the project a visitor sees first, so there is something to try with no sign-in. Made up. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SHEETS = [['A', 'front', 'Front', 0, 0], [null, 'view', 'Birdfeeder', 680, 0], ['B', 'side', 'Side', 0, 540], ['C', 'plan', 'Plan', 680, 540]];
  // { project, records } ready for doc.open(). which: 'birdfeeder', 'bike' or 'blank'.
  V.example = function (which, id) {
    const project = { id: id || `example-${which}`, name: V.SEEDS[which].name, example: true, updated: '2026-01-01T00:00:00.000Z' }, updated = project.updated;
    const ops = V.seedEntries(which).map(({ id: entry, seq, status, rev, batch, author, op }) => (
      { id: `${project.id}-${entry}`, project: project.id, seq, status, rev, batch, author, op, updated }));
    const model = V.replay(ops), blank = which === 'blank';
    const sheets = (blank ? [['A', 'blank', '', 0, 0], [null, 'view', '3-D view', 680, 0]] : SHEETS).map(([number, kind, name, x, y], i) => {
      const model3 = !blank && kind !== 'view' ? true : undefined;
      const s = V.sheets.make({ id: `${project.id}-${number || 'view'}`, project: project.id, number: number || undefined, name, kind, x, y, z: i + 1, updated, model: model3 });
      if (V.sheets.kindOf(s).view) s.window = V.views.windowFor(model, s);
      return s;
    });
    return { project, records: { sheets, ops, items: [], words: [], media: [], notes: [] } };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
