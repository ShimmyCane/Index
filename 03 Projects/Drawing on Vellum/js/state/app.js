/* Drawing on Vellum: what every command, tool, feature and panel is given.

   app.doc       the project and the way to change it       (state/document.js)
   app.session   the sheet in use, what is picked, the tool  (state/session.js)
   app.usage     the count of what is used                   (state/usage.js)
   app.board     the table on the screen                     (board/board.js)
   app.data      the device, the database, files, projects   (data/data.js)
   app.ui        panels, bars, questions, messages           (ui/ui.js)
   app.model()   the model with proposals laid on top: { model, added, changed, removed, problems }, or at a version
   app.toast(text)  app.fail(error)  app.run(command, arg)  app.sheet() the sheet in use, or null  app.picked()       */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createApp = function (o) {
    const app = { BUILD: V.BUILD, doc: V.createDocument(o), session: V.createSession(), usage: V.createUsage() };
    const { doc, session } = app, models = new Map();
    let key = null;
    doc.on('open', () => models.clear());
    app.model = (rev) => {
      const ops = doc.all('ops'), k = ops.map((e) => e.updated + e.id).join();
      if (k !== key) { models.clear(); key = k; }
      const at = rev === undefined || rev === null ? 'now' : rev;
      const still = () => ({ model: V.replay(ops, rev), added: new Set(), changed: new Set(), removed: [], problems: {} });
      if (!models.has(at)) models.set(at, at === 'now' ? V.withProposals(ops) : still());
      return models.get(at);
    };
    app.sheet = () => { const id = session.get().sheet; return id ? doc.sheet(id) : null; };
    app.items = () => { const s = app.sheet(); return s ? doc.items(s.id) : []; };
    // What the picked bar is about: { kind, sheet, items }. kind: 'items', 'picture', 'prints', 'view', 'sheet' or null.
    app.picked = () => {
      const sheet = app.sheet(), ids = new Set(session.get().items), items = sheet && ids.size ? doc.items(sheet.id).filter((i) => ids.has(i.id)) : [];
      const one = items.length === 1 && items[0].kind === 'picture' ? 'picture' : 'items';
      const kind = !sheet ? null : items.length ? one : sheet.set ? 'prints' : sheet.kind === 'view' ? 'view' : 'sheet';
      return { kind, sheet, items, stack: !!sheet && V.sheets.stack(doc.sheets(), sheet).length > 1 };
    };
    app.run = (id, arg) => V.commands.run(app, id, arg);
    // Changes the sheet in use, and what must move with it.
    app.setSheet = (name, s, fields, how) => doc.change(name, (tx) => { for (const [id, f] of V.sheets.together(doc.sheets(), s, fields)) tx.patch('sheets', id, f); }, how);
    app.toast = (text) => app.ui.toast(text);
    app.fail = (err) => { (root.console || {}).warn && root.console.warn(err); if (app.ui) app.ui.fail(err); };
    return app;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
