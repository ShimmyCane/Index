// Details in their bubbles: made, shown when near, drawn in, gone to and back. Run: node tests/smoke_lenses.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js'), { detail } = require('./smoke_drafting.js');
run('lenses', async ({ open, shot }) => {
  const d = await open({ size: 'pc' }), id = await sheet(d, 'lens', { number: 'S1', name: 'Wall section', window: { u0: -50, v0: -50, w: 100, h: 70 } });
  await d.app(([s, list]) => { VL.kit.put(window.vellum, window.vellum.doc.sheet(s), 'Detail', list.filter((q) => q.kind !== 'text' && q.kind !== 'dim').map((q, i) => Object.assign(q, q.kind !== 'hatch' && { z: i }))); }, [id, detail()]);
  await d.draw(id, [[-2, 0], [6, 0]]);
  const all = () => d.app(() => window.vellum.doc.sheets().filter((s) => !s.archived)), made = async () => (await all()).find((s) => s.kind === 'detail' && s.lenses);
  const q = await made();
  assert.ok(q && q.number === 'S1.1' && Math.abs(q.lenses[0].rx - 8) < 0.2, 'a new detail, numbered under its section');
  // close up, a line drawn in the bubble goes on the detail
  await d.app(() => { const a = window.vellum; a.board.fit([a.doc.sheets().find((s) => s.number === 'S1')]); });
  await d.page.waitForTimeout(300);
  await tool(d, 'fine'); await d.draw(id, [[-6, -3], [-2, 3], [3, -2]]);
  assert.strictEqual((await items(d, q.id)).length, 1, 'the line is on the detail sheet');
  const pt = (await items(d, q.id))[0].pts[0]; assert.ok(Math.abs(pt[0] + 6) < 0.3 && Math.abs(pt[1] + 3) < 0.3, `at the same inches: ${pt}`);
  assert.ok(/S1\.1/.test(await d.page.locator('.toast').textContent()), 'and a message names it');
  await tool(d, 'rect'); await d.draw(id, [[-5, 1], [-1, 4]]);
  assert.strictEqual((await items(d, q.id)).length, 2, 'drafting goes there too');
  await d.draw(id, [[10, -20], [20, -10]]);
  assert.strictEqual((await items(d, q.id)).length, 2, 'outside the bubble it goes on the section');
  await shot(d, 'open');
  // what lies under the open bubble cannot be erased from outside
  const before = (await items(d, id)).length;
  await tool(d, 'erase'); await d.draw(id, [[-18, -6], [-4, -1], [2, 2]]);
  const under = (await items(d, id)); assert.ok(under.length === before, 'what is under the bubble stays');
  // to the detail and back
  await d.app((s) => { const a = window.vellum; a.session.set({ sheet: s, tool: 'move' }); a.run('lens.open'); }, id); await d.page.waitForTimeout(500);
  assert.strictEqual(await d.app(() => window.vellum.sheet().number), 'S1.1');
  await shot(d, 'detail');
  await d.app(() => window.vellum.run('lens.back')); await d.page.waitForTimeout(600);
  assert.strictEqual(await d.app(() => window.vellum.sheet().number), 'S1');
  await shot(d, 'back');
  // moved, then taken away
  await tool(d, 'lens'); await d.draw(id, [[2, -1], [4, -1]]);
  assert.ok(Math.abs((await made()).lenses[0].u) < 0.3, 'the bubble moved');
  await d.draw(id, [[1, 1], [1, 1]]); await d.page.getByRole('menuitem', { name: /Take the bubble away/ }).click();
  assert.ok(!(await made()) && (await all()).some((s) => s.number === 'S1.1'), 'the sheet stays');
  await d.done();
});
