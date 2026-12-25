// The drafting tools on the real page: shapes, exact sizes, words, dimensions, hatches, scale; then a made-up wall base
// detail to look at. Run: node tests/smoke_drafting.js [folder for pictures]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js');
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.15);

async function shapes(d, id, shot) {
  const it = () => items(d, id), type = async (t) => { await d.page.keyboard.type(t); await d.page.keyboard.press('Enter'); };
  await tool(d, 'rect'); await d.draw(id, [[2, 2], [9, 6]]); await type('8" x 4"');
  let q = (await it())[0];
  assert.deepStrictEqual([q.kind, q.w, q.h], ['rect', 8, 4], 'a size typed after');
  await tool(d, 'line'); await d.draw(id, [[10.05, 2.05], [15, 2]]);
  q = (await it())[1];
  assert.ok(near(q.a[0], 10, 0.06) && near(q.a[1], 2, 0.06), `a line may begin on a corner: ${q.a}`);
  const tap = async (u, v) => { const [p] = await d.at(id, [[u, v]]); await d.page.mouse.move(...p); await d.page.mouse.down(); await d.page.mouse.up(); };
  await tap(20, 5); await d.page.mouse.move(...(await d.at(id, [[24, 5]]))[0]); await type('6\' @ 90');
  q = (await it())[2];
  assert.ok(near(q.b[1], 5 - 72, 0.1) && near(q.b[0], 20, 0.1), `72 inches straight up: ${q.b}`);
  await d.app(() => window.vellum.run('app.undo'));
  await tool(d, 'poly'); for (const p of [[12, 10], [18, 10], [18, 14], [12, 14], [12, 10]]) await tap(...p);
  q = (await it())[2];
  assert.ok(q.kind === 'poly' && q.closed && q.pts.length === 4, 'a ring closed on its first point');
  await tool(d, 'circle'); await d.draw(id, [[25, 5], [27, 5]]); await type('3"');
  assert.strictEqual((await it())[3].r, 1.5);
  await tool(d, 'arc'); await tap(30, 6); await tap(36, 6); await tap(33, 3);
  q = (await it())[4];
  assert.ok(q.kind === 'arc' && near(q.r, 3) && near(q.c[0], 33), 'an arc through three points');
  // snaps: a line from the end of another, square to the rectangle
  await tool(d, 'line'); await d.draw(id, [[14.95, 2.1], [15.1, 9.9]]);
  q = (await it())[5];
  assert.ok(near(q.b[1], 10, 0.05), `ends on the ring's upper side: ${q.b}`);
  await shot(d, 'shapes');
  return { it, tap };
}
async function notes(d, id, { it, tap }, shot) {
  await tool(d, 'text'); await tap(3, 10);
  await d.page.keyboard.type('Weep at 32" o.c.'); await d.page.keyboard.press('Control+Enter');
  await d.draw(id, [[18, 12], [22, 11]]); await d.page.keyboard.type('Grouted cell\nwith #5 bar'); await shot(d, 'typing'); await d.page.locator('.words button').click();
  let t = (await it()).filter((q) => q.kind === 'text');
  assert.strictEqual(t.length, 2); assert.strictEqual(t[1].leader.length, 1); assert.ok(/\n/.test(t[1].text));
  await tool(d, 'select'); await tap(4, 10); await d.page.waitForTimeout(100); await tap(4, 10);
  await d.page.keyboard.type('Weep at 24" o.c.'); await d.page.keyboard.press('Escape');
  assert.ok((await it()).some((q) => q.text === 'Weep at 24" o.c.'), 'two touches open the words');
  // dimensions, one and a row
  await tool(d, 'dim'); await tap(2, 2); await tap(10, 2); await tap(6, 0.8);
  t = (await it()).filter((q) => q.kind === 'dim');
  assert.ok(t.length === 1 && t[0].mode === 'ortho' && t[0].orient === 'h', 'a dimension');
  await d.app(() => { VL.kit.keep(window.vellum, { row: true }); });
  await tap(12, 10); await tap(12, 14); await tap(10.5, 12); await tap(12, 18); await tap(12, 20); await d.page.keyboard.press('Escape');
  t = (await it()).filter((q) => q.kind === 'dim');
  assert.strictEqual(t.length, 4, 'three in a row'); assert.ok(t.slice(1).every((q) => near(q.at[0], 10.5) && q.orient === 'v'), 'on one line');
  await d.app(() => { VL.kit.keep(window.vellum, { row: false }); });
  // hatch
  await d.app(() => { VL.kit.keep(window.vellum, { pattern: 'cmu' }); });
  await tool(d, 'hatch'); await tap(15, 13);
  t = (await it()).filter((q) => q.kind === 'hatch');
  assert.ok(t.length === 1 && near(Math.abs(await d.app((p) => VL.geo.area(p), t[0].pts)), 24, 0.3), 'the area is found');
  assert.strictEqual((await it())[0].kind, 'hatch', 'and it lies under the lines');
  await shot(d, 'notes');
  // the eraser takes a drafted thing whole, and leaves the hatch unless it alone is touched
  const n = (await it()).length;
  await tool(d, 'erase'); await d.draw(id, [[30, 5.9], [30.2, 6.1]]);
  assert.strictEqual((await it()).length, n - 1); assert.ok(!(await it()).some((q) => q.kind === 'arc'));
  // the scale
  await tool(d, 'measure'); await d.draw(id, [[2, 2], [10, 2]]);
  const box = d.page.locator('[data-option="really"] input'); await box.fill('16\''); await box.press('Enter');
  await shot(d, 'scale');
  await d.page.getByRole('button', { name: 'Change the scale' }).click();
  t = (await it()).find((q) => q.kind === 'rect');
  assert.ok(near(t.w, 192, 0.5), `eight inches are now sixteen feet: ${t.w}`);
  assert.strictEqual(await d.app((s) => window.vellum.doc.sheet(s).scaled, id), 2400);
}
// A made-up wall base: 8 in. CMU on a footing, slab, brick, insulation, flashing. In inches; the slab's top is v = 0.
const detail = () => {
  const R = (u, v, w, h, more) => Object.assign({ kind: 'rect', at: [u, v], w, h, angle: 0, color: 'black', weight: 'w2' }, more), box = (u, v, w, h) => [[u, v], [u + w, v], [u + w, v + h], [u, v + h]];
  const H = (pattern, pts, more) => Object.assign({ kind: 'hatch', pattern, pts, bare: true, weight: 'w1', color: 'black' }, more), L = (a, b, more) => Object.assign({ kind: 'line', a, b, color: 'black', weight: 'w2' }, more);
  const T = (text, at, tip) => ({ kind: 'text', text, at, leader: [tip], h: 0.9, color: 'black' }), D = (a, b, at, orient) => ({ kind: 'dim', mode: 'ortho', orient, a, b, at, h: 0.9, color: 'black', weight: 'w1' });
  const list = [];
  for (let i = 0; i < 4; i++) { const v = -32 + i * 8; list.push(H('cmusec', box(0, v + 0.1875, 7.625, 7.625)), R(0, v + 0.1875, 7.625, 7.625, { weight: 'w3' })); }
  for (let i = 0; i < 12; i++) { const v = -32 + i * 2.6667; list.push(H('brick', box(-6.625, v + 0.18, 3.625, 2.25)), R(-6.625, v + 0.18, 3.625, 2.25)); }
  list.push(H('rigid', box(-2, -32, 2, 32)), R(-2, -32, 2, 32, { weight: 'w1' }), H('concrete', box(-7, 0, 14.625, 12)), R(-7, 0, 14.625, 12, { weight: 'w3' }), H('concrete', box(8.125, -4, 18, 4)), R(8.125, -4, 18, 4, { weight: 'w3' }),
    H('gravel', box(8.125, 0, 18, 4)), L([8.125, 4], [26, 4], { weight: 'w1' }), H('earth', box(-20, 2, 13, 10)), L([-20, 2], [-7, 2], { weight: 'w3' }), H('gypsum', box(8.6, -32, 0.625, 27.5)), R(8.6, -32, 0.625, 27.5, { weight: 'w1' }),
    { kind: 'poly', pts: [[-0.1, -12], [-0.1, -2], [-2, -0.5], [-7.4, -0.3], [-7.8, 0.3]], color: 'red', weight: 'w3' }, { kind: 'circle', c: [3.8, -20], r: 0.3, color: 'black', weight: 'w4' }, L([3.8, -32], [3.8, 10], { weight: 'w3', dash: [1.4, 0.8] }));
  list.push(T('8" CMU, grouted solid', [14, -30], [6, -28]), T('#5 vertical bar at 32" o.c.', [14, -25], [3.9, -23]), T('5/8" gypsum board', [14, -20], [9, -18]), T('4" slab on vapor barrier', [14, -10], [18, -3]),
    T('Flashing, with weeps at 24" o.c.', [-31, -14], [-1.5, -1]), T('Face brick', [-28, -26], [-5, -24]), T('2" rigid insulation', [-31, -20], [-1, -18]),
    D([-6.625, -32], [0, -32], [-3, -36], 'h'), D([0, -32], [7.625, -32], [3, -36], 'h'), D([26.2, -4], [26.2, 0], [29, -2], 'v'), D([26.2, 0], [26.2, 4], [29, 2], 'v'));
  return list;
};
module.exports = { detail };
if (require.main === module) run('drafting', async ({ open, shot }) => {
  const d = await open({ size: 'pc' }), id = await sheet(d, 'rect'), got = await shapes(d, id, shot);
  await notes(d, id, got, shot);
  const two = await sheet(d, 'move', { number: 'D1', name: 'Wall base', window: { u0: -36, v0: -40, w: 80, h: 56 } });
  await d.app(([s, list]) => { VL.kit.put(window.vellum, window.vellum.doc.sheet(s), 'Detail', list.map((q, i) => Object.assign(q, q.kind !== 'hatch' && { z: i }))); }, [two, detail()]);
  await d.page.waitForTimeout(400); await shot(d, 'detail');
  await d.app(() => { const a = window.vellum, c = a.board.camera(); a.board.zoomBy(2.6, [560, 420]); }); await d.page.waitForTimeout(500); await shot(d, 'close');
  await d.done();
});
