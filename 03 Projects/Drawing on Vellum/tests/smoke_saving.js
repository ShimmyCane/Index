// Saving in the real page: this device, two tabs, the database, a new device, and a visitor. node tests/smoke_saving.js
const { run, fakeDatabase } = require('./page.js'), assert = require('assert');
const line = (id, sheet, v) => ({ id, sheet, kind: 'ink', pts: [[0, v, 0.5], [10, v, 0.5]], z: v });
const draw = (d, id, v) => d.app(([i, n]) => { const a = window.vellum, s = a.doc.sheets().find((q) => q.kind !== 'view'); a.doc.change('Draw', (tx) => tx.put('items', { id: i, sheet: s.id, kind: 'ink', pts: [[0, n, 0.5], [10, n, 0.5]], z: n })); return s.id; }, [id, v]);
const has = (d, id) => d.app((i) => !!window.vellum.doc.item(i), id);
const until = (d, fn, arg) => d.page.waitForFunction(fn, arg, { timeout: 15000 });
void line;
run('saving', async ({ open, sizes }) => {
  void sizes;
  // A visitor: nothing is asked of any server, and nothing is kept until something is drawn.
  const visitor = await open({});
  assert.deepStrictEqual(await visitor.app(() => window.vellum.data.projects()), []);
  assert.strictEqual((await visitor.app(() => window.vellum.data.status())).level, 'local');
  await draw(visitor, 'mine-1', 1);
  assert.strictEqual((await visitor.app(() => window.vellum.data.projects())).length, 1, 'a changed example is a project');
  // Closed at once: the line is still there.
  await visitor.page.reload(); await visitor.ready();
  assert.ok(await has(visitor, 'mine-1'), 'a line drawn just before the page closed');
  // Two tabs on one project.
  const page2 = await visitor.context.newPage();
  await page2.goto(visitor.page.url()); await page2.waitForFunction(() => document.documentElement.dataset.ready === 'yes');
  const two = { app: (f, a) => page2.evaluate(f, a), page: page2 };
  await draw(two, 'tab-2', 2);
  await draw(visitor, 'tab-1', 3);
  await until(visitor, () => !!window.vellum.doc.item('tab-2'));
  await until(two, () => !!window.vellum.doc.item('tab-1'));
  await page2.close();
  assert.deepStrictEqual(visitor.database.asked, [], 'a visitor makes no request');
  // Signing in: what was made here goes up.
  await visitor.app(() => window.vellum.data.signIn('a@example.com', 'x'));
  await until(visitor, () => window.vellum.data.status().level === 'saved');
  const db = visitor.database;
  assert.strictEqual(db.db.vl2_projects.size, 1);
  assert.ok(['mine-1', 'tab-1', 'tab-2'].every((id) => db.db.vl2_items.has(id)));

  // A new device: it all comes down, the project opens, and the database keeps everything.
  const before = db.db.vl2_items.size, other = await open({ database: db, signedIn: true, size: 'ipad' });
  await until(other, () => !!window.vellum.doc.item('mine-1'));
  assert.strictEqual(db.db.vl2_items.size, before);
  // Drawn on both, then both saved: every line is on both.
  await draw(visitor, 'from-pc', 4); await draw(other, 'from-ipad', 5);
  for (const d of [visitor, other, visitor]) { await d.app(() => window.vellum.data.syncNow()); }
  assert.ok(await has(visitor, 'from-ipad'));
  await other.app(() => window.vellum.data.syncNow());
  assert.ok(await has(other, 'from-pc'));

  // A picture goes to the bucket and comes back on the other device.
  const id = await visitor.app(async () => { const m = await window.vellum.data.media.put(new Blob(['picture'], { type: 'image/png' }), { sheet: window.vellum.doc.sheets()[0].id, kind: 'picture' }); await window.vellum.data.syncNow(); return m.id; });
  await other.app(() => window.vellum.data.syncNow());
  assert.strictEqual(await other.app(async (i) => (await window.vellum.data.media.get(i)).text(), id), 'picture');
  assert.strictEqual(db.db.vl2_media.get(id).data.sent, true);

  // Offline: it waits, says so, and goes when the connection is back.
  await visitor.context.setOffline(true);
  await draw(visitor, 'offline', 6);
  await visitor.app(() => window.vellum.data.flush());
  assert.strictEqual((await visitor.app(() => window.vellum.data.status())).text, 'LOCAL ONLY');
  assert.ok(!db.db.vl2_items.has('offline'));
  await visitor.context.setOffline(false);
  await until(visitor, () => window.vellum.data.status().level === 'saved' && !window.vellum.data.status().waiting);
  assert.ok(db.db.vl2_items.has('offline'));

  // New, renamed, archived, deleted.
  const p = await visitor.app(async () => { const a = window.vellum, q = await a.data.newProject('Kite'); await a.data.rename(q.id, 'Kite two'); return q.id; });
  assert.strictEqual(await visitor.app(() => window.vellum.doc.project().name), 'Kite two');
  await draw(visitor, 'kite-line', 1);
  await visitor.app(() => window.vellum.doc.change('Part', (tx) => tx.put('ops', { id: 'kite-op', seq: 1, status: 'accepted', rev: 1, batch: 'b', author: 'ai', op: { op: 'add', id: 'spar', shape: 'box' } })));
  await visitor.app(() => window.vellum.data.syncNow());
  await other.app(() => window.vellum.data.syncNow());
  assert.ok((await other.app(() => window.vellum.data.projects())).some((q) => q.name === 'Kite two'));
  await other.app((q) => window.vellum.data.openProject(q), p);
  await visitor.app((q) => window.vellum.data.remove(q), p);
  await visitor.app(() => window.vellum.data.syncNow());
  assert.strictEqual(db.db.vl2_items.get('kite-line').data.pts, undefined, 'nothing of a deleted project is left in the database');
  await other.app(() => window.vellum.data.syncNow());
  assert.notStrictEqual(await other.app(() => window.vellum.doc.project().id), p, 'the other device leaves a deleted project');

  // Usage and shortcuts go with the owner.
  await visitor.app(async () => { window.vellum.usage.count('test.command'); await window.vellum.data.keys.save({ id: 'k1', name: 'Mine', keys: { fit: ['F'] } }); await window.vellum.data.flush(); await window.vellum.data.syncNow(); });
  await other.app(() => window.vellum.data.syncNow());
  assert.ok((await other.app(() => window.vellum.usage.report(0))).some((r) => r.command === 'test.command'));
  assert.strictEqual((await other.app(() => window.vellum.data.keys.list()))[0].name, 'Mine');
  await other.done();
  await visitor.done();
});
