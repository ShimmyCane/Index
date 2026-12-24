// Sheets laid over each other, lifted apart, called up by number, copied live, shaded on the back. Run: node tests/smoke_stacks.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js');
run('stacks', async ({ open, shot }) => {
  const d = await open({ size: 'pc' }), a = await sheet(d, 'bold', { kind: 'plan', number: 'A1', name: 'Ground floor' });
  await d.app(() => { const v = window.vellum; v.doc.change('Two more', (tx) => { for (const [id, number, name, x] of [['two', 'A1.1', 'Upper floor', 900], ['three', 'A1.2', 'Roof', 1800]]) tx.put('sheets', Object.assign(VL.sheets.make({ id, kind: 'plan', number, name, x, y: 0, w: 800, h: 560 }), { window: { u0: 0, v0: 0, w: 40, h: 28 } })); }); });
  await d.draw(a, [[4, 4], [36, 4], [36, 24], [4, 24], [4, 4]]);
  await d.app(() => window.vellum.board.fit(null)); await d.page.waitForTimeout(200);
  const get = (id) => d.app((s) => window.vellum.doc.sheet(s), id), go = (id, c, arg) => d.app(([s, q, x]) => { const v = window.vellum; if (s) v.session.set({ sheet: s, items: [] }); return v.run(q, x); }, [id, c, arg]);
  await d.draw('two', [[6, 6], [20, 12], [30, 8]]); await d.draw('three', [[10, 14], [30, 14]]);
  // laid over
  await go('two', 'stack.lay'); await d.page.getByRole('menuitem', { name: /Ground floor/ }).click();
  await go('three', 'stack.lay');
  assert.deepStrictEqual([(await get('two')).liesOn, (await get('three')).liesOn], [a, a]);
  await d.page.waitForTimeout(400); await shot(d, 'laid');
  // lifted apart, and put in another order
  await go('three', 'stack.apart'); await d.page.waitForTimeout(600); await shot(d, 'apart');
  assert.deepStrictEqual(await d.app(() => VL.lifted.showing()), [a, 'two', 'three']);
  const mid = async (id) => { const b = await d.page.locator(`.layer[data-sheet="${id}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const p = await mid('three'), q = await mid('two'); await d.page.mouse.move(...p); await d.page.mouse.down(); await d.page.mouse.move(q[0], q[1] + 25, { steps: 6 }); await d.page.mouse.up();
  assert.deepStrictEqual(await d.app(() => VL.lifted.showing()), [a, 'three', 'two'], 'dragged down one');
  assert.ok((await get('two')).z > (await get('three')).z);
  await d.page.mouse.click(...(await mid('three'))); await d.page.waitForTimeout(100);
  assert.strictEqual(await d.app(() => window.vellum.sheet().id), 'three', 'a tap goes to it'); assert.strictEqual(await d.app(() => VL.lifted.showing()), null);
  await go('three', 'stack.lift'); assert.ok(!(await get('three')).liesOn);
  // by number, as talk asks for it
  await go(null, 'stack.show', 'A1'); await d.page.waitForTimeout(600); await shot(d, 'number');
  assert.strictEqual((await d.app(() => VL.lifted.showing())).length, 3); await d.page.keyboard.press('Escape');
  assert.strictEqual(await d.app(() => VL.lifted.showing()), null);
  // a live copy
  await go(a, 'stack.copy'); const copy = await d.app(() => window.vellum.doc.sheets().find((s) => s.copyOf));
  assert.ok(copy && copy.copyOf === a && /^[B-Z]$/.test(copy.number), 'a live copy, with a letter of its own');
  // the back: shaded from behind, so it lies mirrored
  await d.app((s) => { const v = window.vellum; v.board.fit([v.doc.sheet(s)]); }, copy.id); await d.page.waitForTimeout(300);
  await go(copy.id, 'stack.back'); await d.draw(copy.id, [[8, 10], [12, 14], [8, 18]]); await d.page.waitForTimeout(200); await shot(d, 'back');
  const back = (await items(d, copy.id))[0];
  assert.ok(back.back && Math.abs(back.pts[0][0] - 32) < 0.3 && Math.abs(back.pts[0][1] - 10) < 0.3, `mirrored: ${back.pts[0]}`);
  await go(copy.id, 'stack.back'); await d.page.waitForTimeout(200); await shot(d, 'front');
  await go(copy.id, 'stack.lock'); assert.ok((await get(copy.id)).locked);
  await d.done();
});
