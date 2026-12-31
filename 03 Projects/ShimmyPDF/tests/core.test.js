const { start, assert } = require('./harness');
(async () => {
  const t = await start();
  await t.open('report');
  assert.strictEqual(await t.page.evaluate(() => SP.store.pages().length), 3);
  const r = await t.page.evaluate(() => {
    const m = SP.store.addMarkup(SP.store.newMarkup('none', 'p1', [[10, 10], [60, 10], [60, 40]]));
    const n = () => SP.store.markups().length, a = n();
    SP.store.undo(); const b = n(); SP.store.redo(); const c = n();
    SP.store.merge([{ id: 'r1', by: 'other', at: new Date().toISOString(), changes: [{ k: 'mk:x', v: Object.assign({}, m, { id: 'x', author: 'other' }), prev: null }] }]);
    SP.store.undo(); return [a, b, c, n(), SP.store.markups()[0].id];
  });
  assert.deepStrictEqual(r, [1, 0, 1, 1, 'x']);
  await t.page.waitForTimeout(800); await t.page.reload(); await t.page.waitForSelector('body[data-ready]');
  assert.strictEqual(await t.page.evaluate(() => SP.store.markups().length), 1, 'work kept after reload');
  await t.done(); console.log('core: ok');
})().catch((e) => { console.error(e); process.exit(1); });
