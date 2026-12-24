// Drafting with a Pencil and fingers on an iPad, and what a phone shows of it. Run: node tests/smoke_hands.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js'), { detail } = require('./smoke_drafting.js');
run('hands', async ({ open, shot }) => {
  const pen = { kind: 'pen' }, d = await open({ size: 'ipad' }), id = await sheet(d, 'hb', { number: 'S1', name: 'Wall section', window: { u0: -50, v0: -50, w: 100, h: 70 } });
  const cdp = await d.context.newCDPSession(d.page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 0 }] : [] });
  const finger = async (from, to) => { const [a, b] = await d.at(id, [from, to]); await send('touchStart', a);
    for (let i = 1; i <= 6; i++) await send('touchMove', a.map((n, k) => n + (b[k] - n) * i / 6)); await send('touchEnd'); };
  await d.draw(id, [[-40, 10], [-20, 14], [-10, 8]], pen);
  await tool(d, 'rect'); await d.draw(id, [[-40, -40], [-20, -30]], pen);
  await tool(d, 'line'); await d.draw(id, [[-40, -20], [-20, -20]], pen);
  assert.deepStrictEqual((await items(d, id)).map((q) => q.kind).sort(), ['ink', 'line', 'rect']);
  // a finger slides the sheet, and draws nothing
  await finger([20, 0], [30, 10]); assert.strictEqual((await items(d, id)).length, 3);
  await d.app((s) => { const a = window.vellum; a.board.fit([a.doc.sheet(s)]); }, id); await d.page.waitForTimeout(200);
  // the shield is moved by a finger while the eraser is in hand
  await d.app(() => window.vellum.run('tool:shield')); await d.page.waitForTimeout(80);
  const plate = () => d.app((s) => VL.plates.shieldOn(s), id), was = await plate();
  await finger([was.u, was.v + was.w * 0.28], [was.u + 10, was.v + was.w * 0.28 + 5]);
  assert.ok(Math.abs((await plate()).u - was.u - 10) < 1, 'moved by a finger'); await shot(d, 'ipad');
  await d.app(() => window.vellum.run('tool:shield')); await d.page.waitForTimeout(80);
  await d.app(([s, list]) => { const a = window.vellum; VL.kit.put(a, a.doc.sheet(s), 'Detail', list); a.run('stack.show', 'S1'); }, [id, detail()]);
  await d.page.waitForTimeout(200);
  await tool(d, 'select'); await d.draw(id, [[4, -20], [4, -20]], pen); await shot(d, 'picked');
  assert.ok((await d.app(() => window.vellum.session.get().items)).length, 'picked with the pen');
  assert.ok(await d.app(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the page');
  await d.done();
  const p = await open({ size: 'phone' }), q = await sheet(p, 'move', { number: 'S1', name: 'Wall section', window: { u0: -50, v0: -50, w: 100, h: 70 } });
  await p.app(([s, list]) => { const a = window.vellum;
    a.doc.change('More', (tx) => tx.put('sheets', Object.assign(VL.sheets.make({ id: 'x', kind: 'section', number: 'S1.1', name: 'Base', x: 2000, y: 0 }),
    { window: { u0: 0, v0: 0, w: 40, h: 28 } }))); VL.kit.put(a, a.doc.sheet(s), 'Detail', list); }, [q, detail()]);
  await p.page.waitForTimeout(200); await shot(p, 'phone');
  await p.app(() => window.vellum.run('stack.show', 'S1')); await p.page.waitForTimeout(600); await shot(p, 'phone_stack');
  assert.ok(await p.app(() => document.documentElement.scrollWidth <= innerWidth));
  await p.done();
});
