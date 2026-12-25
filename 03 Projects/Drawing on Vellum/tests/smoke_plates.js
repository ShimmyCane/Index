// The shield, a triangle, a French curve and the brush. Run: node tests/smoke_plates.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js');
run('plates', async ({ open, shot }) => {
  const d = await open({ size: 'pc' }), id = await sheet(d, 'bold', { number: 'P1', name: 'Plates', window: { u0: 0, v0: 0, w: 40, h: 28 } });
  const now = () => d.app(() => window.vellum.session.get().tool), on = () => d.app((s) => VL.plates.on(s), id);
  const press = async (name) => { await d.app((n) => window.vellum.run(`tool:${n}`), name); await d.page.waitForTimeout(80); };
  // a line along a triangle is straight, whatever the hand does
  await press('triangle');
  assert.strictEqual(await now(), 'bold', 'the pen comes back');
  let [t] = await on();
  assert.strictEqual(t.kind, 't45');
  const base = t.v + t.w / 2;
  await d.draw(id, [[t.u - t.w * 0.3, base + 0.1], [t.u, base + 0.9], [t.u + t.w * 0.3, base - 0.7]]);
  let [line] = await items(d, id);
  assert.ok(line.pts.every((p) => Math.abs(p[1] - base) < 0.02), JSON.stringify(line.pts));
  await shot(d, 'triangle');
  // with a pen, its body is what moves it
  const x = t.u - t.w * 0.435, y = t.v + t.w * 0.2, was = t.u;
  await d.draw(id, [[x, y], [x - 5, y - 2]]);
  [t] = await on();
  assert.strictEqual((await items(d, id)).length, 1); assert.ok(Math.abs(t.u - was + 5) < 0.3, `dragged by its body: ${t.u}`);
  await press('triangle'); assert.strictEqual((await on()).length, 0, 'the same button takes it away');
  // the curve
  await press('curve');
  const edge = await d.app((s) => VL.platework.rings(VL.plates.on(s)[0])[0].filter((p, i) => i % 6 === 0).slice(8, 22), id);
  await d.draw(id, edge.map((p) => [p[0], p[1] - 0.2]));
  line = (await items(d, id))[1];
  assert.ok(await d.app(([s, pts]) => pts.every((p) => VL.platework.edge(VL.plates.on(s)[0], p, 0.1)), [id, line.pts]), 'the line is on the edge');
  await shot(d, 'curve'); await press('curve');
  // the shield: only what shows is rubbed out
  await d.app((s) => VL.kit.put(window.vellum, window.vellum.doc.sheet(s), 'Ink', [{ kind: 'ink', pen: 'hb', pts: Array.from({ length: 60 }, (_, i) => [5 + i / 2, 15, 0.6]) }]), id);
  await press('shield'); assert.strictEqual(await now(), 'erase');
  const [l] = await on();
  await d.draw(id, [[l.u - l.w * 0.45, 15], [l.u + l.w * 0.4, 15]]); await shot(d, 'shield');
  const runs = (await items(d, id)).filter((q) => q.kind === 'ink' && Math.abs(q.pts[0][1] - 15) < 0.01);
  assert.ok(runs.length > 1, `in pieces: ${runs.length}`);
  // the brush
  await press('shield');
  const wear = () => d.app((s) => window.vellum.doc.sheet(s).wear, id);
  assert.ok((await wear()).ghosts.length);
  await tool(d, 'brush'); await d.draw(id, [[2, 15], [20, 15], [38, 15]]);
  assert.ok(!((await wear()).ghosts || []).length, 'dusted off');
  await d.done();
});
