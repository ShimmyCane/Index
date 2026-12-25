// Two devices on one account: what one deletes never takes the other's new lines with it, and two examples stay two.
// Run: node tests/smoke_two_devices.js
'use strict';
const assert = require('assert');
const { run } = require('./page.js');
const sync = (d) => d.app(() => window.vellum.data.syncNow());
const line = (d, id, sheet) => d.app(async ([i, s]) => { const a = window.vellum; a.doc.change('Line', (tx) => tx.put('items', { id: i, sheet: s, kind: 'ink', pen: 'hb', pts: [[0, 0, 0.5], [5, 5, 0.5]] })); await a.data.flush(); }, [id, sheet]);
const shown = (d, id) => d.app((i) => { const a = window.vellum, it = a.doc.item(i); return !!it && !!a.doc.sheet(it.sheet); }, id);
run('two_devices', async ({ open }) => {
  const a = await open({ signedIn: true }), database = a.database;
  const p = await a.app(async () => (await window.vellum.data.newProject('Kite')).id), sheet = `${p}-A`;
  await line(a, 'first', sheet); await sync(a);
  const b = await open({ database, signedIn: true, size: 'ipad' });
  await b.page.waitForFunction((q) => window.vellum.data.projects().some((r) => r.id === q), p);
  await b.app((q) => window.vellum.data.openProject(q), p);

  // a sheet deleted there, drawn on here
  await b.context.setOffline(true);
  await line(b, 'late', sheet);
  await a.app((q) => { const v = window.vellum; v.doc.change('Delete a sheet', (tx) => { for (const i of v.doc.items(q)) tx.remove('items', i.id); tx.remove('sheets', q); }); }, sheet);
  await sync(a);
  await b.context.setOffline(false);
  await sync(b); await sync(b); await sync(a);
  for (const d of [a, b]) {
    assert.ok(await shown(d, 'late'), 'the late line is on a sheet');
    assert.ok(!(await shown(d, 'first')), 'what was deleted stays deleted');
  }
  // deleted with nothing new on it: it stays deleted
  await a.app((q) => { const v = window.vellum; v.doc.change('Delete a sheet', (tx) => { for (const i of v.doc.items(q)) tx.remove('items', i.id); tx.remove('sheets', q); }); }, sheet);
  await sync(a); await sync(b); await sync(b);
  assert.ok(!(await b.app((q) => !!window.vellum.doc.sheet(q), sheet)));

  // a project deleted there, drawn on here
  const own = await a.app(() => window.vellum.doc.sheets()[0].id);
  await b.context.setOffline(true);
  await line(b, 'mine', own);
  await a.app((q) => window.vellum.data.remove(q), p); await sync(a);
  await b.context.setOffline(false);
  await sync(b); await sync(b);
  const now = await b.app(() => { const v = window.vellum; return { id: v.doc.project().id, name: v.doc.project().name, lines: v.doc.all('items').length }; });
  assert.deepStrictEqual([now.name, now.lines, now.id === p], ['Recovered: Kite', 1, false], 'the project is kept with the new line');
  await sync(a);
  assert.ok((await a.app(() => window.vellum.data.projects())).some((q) => q.id === now.id), 'and it reaches the other device');
  // with nothing unsent there is no copy
  await a.app((q) => window.vellum.data.remove(q), now.id); await sync(a); await sync(b);
  assert.ok(!(await b.app(() => window.vellum.data.projects())).some((q) => /Kite/.test(q.name)));
  await a.done(); await b.done();

  // the example, drawn on by two visitors who then sign in
  const c = await open(), e = await open({ database: c.database });
  for (const [d, name] of [[c, 'One'], [e, 'Two']]) {
    await d.app(async (n) => { const v = window.vellum; if (!v.doc.project().example) await v.data.openExample('birdfeeder'); v.doc.change('Name', (tx) => tx.patch('sheets', v.doc.sheets()[0].id, { name: n })); await v.data.rename(v.doc.project().id, n); await v.data.signIn('a@example.com', 'x'); }, name);
  }
  await sync(c); await sync(e); await sync(c);
  for (const d of [c, e]) assert.deepStrictEqual((await d.app(() => window.vellum.data.projects().map((q) => q.name))).sort(), ['One', 'Two']);
  await c.done(); await e.done();
});
