// The pens, the eraser, moving and picking, on the real page. Run: node tests/smoke_tools.js [folder for pictures]
const { run } = require('./page.js'), assert = require('assert');

// A sheet of its own, filling the table, with a tool in hand. window: { u0, v0, w, h } in inches.
async function sheet(d, tool, more) {
  return d.app(([t, o]) => {
    const a = window.vellum, id = VL.uid('s');
    a.doc.change('Test sheet', (tx) => {
      for (const s of tx.sheets()) tx.patch('sheets', s.id, { archived: true });
      tx.put('sheets', Object.assign(VL.sheets.make({ kind: 'detail', number: 'T1', name: 'Test', x: 0, y: 0, w: 800, h: 560 }), { id, window: { u0: 0, v0: 0, w: 40, h: 28 } }, o));
    });
    a.session.set({ sheet: id, tool: t, panel: null }); a.board.fit(null);
    return new Promise((ok) => setTimeout(() => ok(id), 200));
  }, [tool, more || {}]);
}
const items = (d, id) => d.app((s) => window.vellum.doc.items(s), id);
const tool = (d, t) => d.app((q) => window.vellum.run(`tool:${q}`), t);
module.exports = { sheet, items, tool };
if (require.main !== module) return;

run('tools', async ({ open, shot }) => {
  const d = await open({ size: 'pc' }), id = await sheet(d, 'pencil'), it = () => items(d, id);
  // ---------- pens
  for (const [i, t] of ['pencil', 'hb', 'h2', 'b2', 'fine', 'bold', 'marker', 'cpen'].entries()) {
    await tool(d, t);
    await d.draw(id, [[2, 3 + i * 2.4], [6, 2 + i * 2.4], [10, 3.6 + i * 2.4], [14, 3 + i * 2.4]], { kind: i % 2 ? 'mouse' : 'pen' });
  }
  let list = await it();
  assert.deepStrictEqual(list.map((q) => q.pen), ['red', 'hb', 'h2', 'b2', 'fine', 'bold', 'marker', 'cpen']);
  assert.ok(list.every((q) => q.kind === 'ink' && Math.abs(q.pts[0][0] - 2) < 0.1 && Math.abs(q.pts[q.pts.length - 1][0] - 14) < 0.1), 'lines begin and end where the pen did');
  await d.page.keyboard.down('Shift'); await tool(d, 'fine'); await d.draw(id, [[20, 4], [25, 4.4], [32, 4.1]]); await d.page.keyboard.up('Shift');
  list = await it();
  assert.strictEqual(list[8].pts.length, 2, 'Shift makes a straight line');
  assert.ok(Math.abs(list[8].pts[0][1] - list[8].pts[1][1]) < 0.02, 'and a level one');
  await shot(d, 'pens');
  // ---------- eraser
  await tool(d, 'erase');
  await d.draw(id, [[26, 2.6], [26, 5.6]]);
  list = await it();
  assert.strictEqual(list.filter((q) => q.pen === 'fine').length, 3, 'the line is in two pieces');
  assert.ok(await d.app((s) => window.vellum.doc.sheet(s).wear.ghosts.length === 1, id), 'a trace stays');
  await d.app(() => window.vellum.run('app.undo'));
  assert.strictEqual((await it()).length, 9, 'one Undo brings it back');
  // ---------- picking, moving, handles
  await tool(d, 'rect'); await d.draw(id, [[20, 8], [28, 12]]);
  await tool(d, 'circle'); await d.draw(id, [[33, 10], [35, 10]]);
  await tool(d, 'select'); await d.draw(id, [[24, 8], [24, 8]]);
  const picked = () => d.app(() => window.vellum.picked().items.map((q) => q.kind));
  assert.deepStrictEqual(await picked(), ['rect'], 'a touch picks it');
  await shot(d, 'picked');
  await d.draw(id, [[20, 9], [20, 16]]);
  let r = (await it()).find((q) => q.kind === 'rect');
  assert.ok(Math.abs(r.at[1] - 15) < 0.3 && Math.abs(r.at[0] - 20) < 0.3, `moved: ${r.at}`);
  const [c1] = await d.at(id, [[r.at[0] + r.w, r.at[1] + r.h]]), [c2] = await d.at(id, [[30, 22]]);
  await d.page.mouse.move(...c1); await d.page.mouse.down(); await d.page.mouse.move(...c2, { steps: 5 }); await d.page.mouse.up();
  r = (await it()).find((q) => q.kind === 'rect');
  assert.ok(Math.abs(r.w - 10) < 0.3 && Math.abs(r.h - 7) < 0.3, `stretched by its corner: ${r.w} ${r.h}`);
  await d.page.keyboard.press('ArrowRight');
  assert.ok((await it()).find((q) => q.kind === 'rect').at[0] > r.at[0], 'an arrow nudges it');
  await d.page.keyboard.press('Control+c'); await d.page.keyboard.press('Control+v'); await d.page.keyboard.press('Control+d');
  assert.strictEqual((await it()).filter((q) => q.kind === 'rect').length, 3, 'copied and doubled');
  await d.page.keyboard.press('Delete');
  assert.strictEqual((await it()).filter((q) => q.kind === 'rect').length, 2, 'deleted');
  await d.draw(id, [[18.5, 6], [39, 27]]);
  assert.strictEqual((await picked()).length, 3, 'a box to the right takes what is inside');
  await d.page.keyboard.press('Control+g');
  await d.draw(id, [[33, 12], [33, 12]]);
  assert.strictEqual((await picked()).length, 3, 'a group is picked with one touch');
  for (const c of ['mirror', 'turn', 'ungroup', 'back', 'front']) await d.app((q) => window.vellum.run(`item.${q}`), c);
  await shot(d, 'group');
  const used = await d.app(() => window.vellum.usage.rows().map((q) => [q.command, q.uses, q.seconds]));
  assert.ok(used.some(([c, n]) => c === 'tool:pencil' && n === 1) && used.some(([c, n, s]) => c === 'tool:fine' && n === 2 && s > 0), 'each tool is counted');
  await d.done();
});
