// Markup: the tools driven with the mouse, numbers asserted, zero page errors. SHOTS=<folder> also saves screenshots.
const { start, assert } = require('./harness');
const path = require('path');
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= (tol === undefined ? 1.5 : tol), `${what || ''} ${a} is not near ${b}`);
(async () => {
  const t = await start({ width: 1500, height: 950 });
  const { page } = t;
  await t.open('plan-a');
  await page.evaluate(() => { SP.viewer.zoom(1); document.getElementById('view').scrollTop = 0; });
  const all = () => page.evaluate(() => SP.store.markups());
  const sel = () => page.evaluate(() => SP.selection.ids().map((id) => SP.store.get('mk:' + id)));
  const last = async () => { const l = await sel(); return l[l.length - 1]; };
  const clear = () => page.evaluate(() => { SP.viewer.setTool(null); const ids = SP.store.markups().map((m) => m.id); SP.store.tx((x) => ids.forEach((id) => x.del('mk:' + id))); SP.selection.set([]); SP.ui.use('select'); });
  const tool = (key) => page.keyboard.press(key);
  const use = (id) => page.click(`[data-tool="${id}"]`);
  const click = async (x, y, o) => { const p = await t.at('p1', x, y); await page.mouse.click(p.x, p.y, o); };
  const slow = () => page.waitForTimeout(500);   // so two clicks are not read as a double click
  const bbox = (m) => page.evaluate((p) => SP.geom.bbox(p), m.pts);
  const count = async () => (await all()).length;
  const undo = () => page.keyboard.press('Control+z');

  // Box: drawn with the mouse, one undo step.
  await tool('b'); await t.drag('p1', [100, 100], [200, 160]);
  let m = await last();
  assert.strictEqual(m.type, 'rect');
  let b = await bbox(m); near(b.x, 100); near(b.y, 100); near(b.w, 100); near(b.h, 60);
  await undo(); assert.strictEqual(await count(), 0);
  await page.keyboard.press('Control+Shift+Z'); assert.strictEqual(await count(), 1);

  // Select: tap, move, scale by a corner, stretch a side, rotate, nudge.
  await tool('v'); await click(400, 80); assert.strictEqual((await sel()).length, 0, 'tap on empty clears');
  await click(100, 130); assert.strictEqual((await sel()).length, 1, 'tap on the edge selects');
  await slow(); await t.drag('p1', [100, 112], [130, 132]);
  b = await bbox((await sel())[0]); near(b.x, 130); near(b.y, 120); near(b.w, 100);
  await t.drag('p1', [230, 180], [330, 240]);
  b = await bbox((await sel())[0]); near(b.x, 130, 1.5, 'anchor'); near(b.w, 200); near(b.h, 120);
  await t.drag('p1', [330, 180], [280, 180]);
  b = await bbox((await sel())[0]); near(b.w, 150, 1.5, 'side'); near(b.h, 120);
  const rot = await page.evaluate(() => { const c = document.querySelector('.hud [data-h="rot"] circle'); return [+c.getAttribute('cx'), +c.getAttribute('cy')]; });
  await page.keyboard.down('Shift'); await t.drag('p1', rot, [205 + 86, 180]); await page.keyboard.up('Shift');
  let g = await page.evaluate(() => SP.markup.geometry(SP.store.get('mk:' + SP.selection.ids()[0])));
  near(g.angle, 90, 0.01, 'rotate'); near(g.w, 150); near(g.h, 120);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowDown');
  const g2 = await page.evaluate(() => SP.markup.geometry(SP.store.get('mk:' + SP.selection.ids()[0])));
  near(g2.x, g.x + 1, 0.01); near(g2.y, g.y + 10, 0.01);
  await page.keyboard.press('Delete'); assert.strictEqual(await count(), 0, 'delete');
  await undo(); assert.strictEqual(await count(), 1);
  await clear();

  // Property panel: geometry, stroke, dash, status, tier, class.
  await tool('b'); await t.drag('p1', [100, 100], [200, 160]); await tool('v');
  if (await page.getAttribute('[data-panel="props"]', 'data-collapsed') === 'true') await page.click('[data-panel="props"] .panelHead');
  const field = async (name, v) => { await page.fill(`[data-f="${name}"]`, String(v)); await page.press(`[data-f="${name}"]`, 'Tab'); await page.waitForTimeout(60); };
  await field('gx', 300); await field('gw', 50); await field('gh', 40);
  b = await bbox((await sel())[0]); near(b.x, 300, 0.01); near(b.w, 50, 0.01); near(b.h, 40, 0.01);
  await field('gangle', 30); g = await page.evaluate(() => SP.markup.geometry(SP.store.get('mk:' + SP.selection.ids()[0]))); near(g.angle, 30, 0.01); near(g.w, 50, 0.01);
  await field('width', 4); await page.selectOption('[data-f="dash"]', '6 3'); await page.waitForTimeout(60);
  await page.selectOption('[data-f="status"]', 'done'); await page.waitForTimeout(60);
  await page.selectOption('[data-f="tier"]', 'critical'); await page.waitForTimeout(60);
  m = (await sel())[0];
  assert.deepStrictEqual([m.style.width, m.style.dash, m.status, m.tier], [4, [6, 3], 'done', 'critical']);
  // CSS-like reader, on known input.
  const css = await page.evaluate(() => SP.markup.parseCss('stroke: #c00; width: 2; dash: 6 3; fill: none;\nwobble: 3; stroke: nonsense'));
  assert.deepStrictEqual(css.style, { stroke: '#c00', width: 2, dash: [6, 3], fill: 'none' });
  assert.deepStrictEqual(css.bad, ['wobble: 3', 'stroke: nonsense']);
  await page.fill('[data-f="clsName"]', 'demo'); await page.fill('[data-f="clsCss"]', 'stroke: #00f; width: 3; dash: 2 2; fill: none;');
  await page.click('[data-f="clsSave"]'); await page.waitForTimeout(60);
  await page.selectOption('[data-f="cls"]', 'demo'); await page.waitForTimeout(60);
  const st = await page.evaluate(() => SP.types.style(SP.store.get('mk:' + SP.selection.ids()[0])));
  assert.deepStrictEqual([st.stroke, st.width, st.dash, st.cls], ['#00f', 3, [2, 2], 'demo']);
  await clear();

  // Text note and leader: typed on the page, one undo step each.
  await tool('t'); await t.drag('p1', [420, 80], [560, 110]); await page.keyboard.type('Check this wall before pouring the slab'); await click(700, 560);
  await page.waitForTimeout(50);
  let list = await all(); assert.strictEqual(list.length, 1); assert.strictEqual(list[0].type, 'text'); assert.ok(list[0].text.startsWith('Check this'));
  const lines = await page.evaluate(() => SP.types.prims(SP.store.markups()[0]).filter((p) => p.k === 'text').length);
  assert.ok(lines >= 2, 'wraps');
  await undo(); assert.strictEqual(await count(), 0);
  await tool('a'); await t.drag('p1', [216, 330], [420, 260]); await page.keyboard.type('New wall'); await page.keyboard.press('Escape');
  m = (await all())[0]; assert.strictEqual(m.type, 'callout'); assert.strictEqual(m.pts.length, 5); near(m.pts[4][0], 216); near(m.pts[4][1], 330);
  // Double tap with select edits the text.
  await tool('v'); await click(450, 262); await click(450, 262);
  await page.waitForSelector('.mkEdit'); await page.fill('.mkEdit', 'Changed note'); await page.keyboard.press('Escape');
  assert.strictEqual((await all())[0].text, 'Changed note');
  await page.click('[data-f="addLeader"]'); await page.waitForTimeout(60);
  assert.strictEqual((await all())[0].pts.length, 6);
  await clear();

  // Line, polyline, polygon, arc, cloud, ellipse, pen, highlight.
  await tool('l'); await t.drag('p1', [72, 520], [272, 520]);
  m = await last(); assert.strictEqual(m.type, 'line'); near(m.pts[1][0], 272);
  await slow(); await click(72, 540); await slow(); await click(172, 540);
  assert.strictEqual(await count(), 2, 'click, click makes a line');
  await tool('p'); for (const [x, y] of [[400, 500], [450, 540], [500, 500]]) { await click(x, y); await slow(); }
  await click(550, 540); await click(550, 540);
  m = await last(); assert.strictEqual(m.type, 'polyline'); assert.strictEqual(m.pts.length, 4);
  await use('polygon'); for (const [x, y] of [[600, 100], [700, 100], [700, 160]]) { await click(x, y); await slow(); }
  await page.keyboard.press('Enter');
  m = await last(); assert.strictEqual(m.type, 'polygon'); assert.strictEqual(m.pts.length, 3);
  await tool('r'); for (const [x, y] of [[600, 250], [650, 200], [700, 250]]) { await click(x, y); await slow(); }
  m = await last(); assert.strictEqual(m.type, 'arc');
  const arc = await page.evaluate((p) => SP.geom.arc3(p[0], p[1], p[2]), m.pts); near(arc.r, 50, 1);
  await tool('c'); await t.drag('p1', [90, 180], [200, 260]);
  assert.strictEqual((await last()).type, 'cloud');
  await use('ellipse'); await t.drag('p1', [600, 300], [700, 360]); assert.strictEqual((await last()).type, 'ellipse');
  await use('highlight'); await t.drag('p1', [70, 472], [300, 488]); assert.strictEqual((await last()).type, 'highlight');
  await use('pen'); await t.drag('p1', [500, 450], [560, 480]);
  assert.strictEqual((await all()).filter((x) => x.type === 'pen')[0].pts.length, 3);
  // Stretch one point of a polyline, then one side of a polygon.
  await tool('v'); const pl = (await all()).find((x) => x.type === 'polyline');
  await click(425, 520); await slow();
  await t.drag('p1', pl.pts[1], [450, 560]);
  m = (await all()).find((x) => x.type === 'polyline'); near(m.pts[1][1], 560); near(m.pts[0][1], 500); near(m.pts[2][1], 500);
  await click(650, 100); await slow();
  await t.drag('p1', [650, 100], [650, 80]);
  m = (await all()).find((x) => x.type === 'polygon'); near(m.pts[0][1], 80); near(m.pts[1][1], 80); near(m.pts[2][1], 160);
  // Box select (left to right: inside only), group, ungroup, order.
  await click(760, 580); await slow(); await t.drag('p1', [590, 190], [720, 370]);
  assert.deepStrictEqual((await sel()).map((x) => x.type).sort(), ['arc', 'ellipse']);
  await page.keyboard.press('Control+g');
  await click(760, 580); await slow(); await click(650, 200);
  assert.strictEqual((await sel()).length, 2, 'a tap takes the whole group');
  await page.keyboard.press('Control+Shift+G'); assert.strictEqual((await sel()).filter((x) => x.group).length, 0);
  await page.keyboard.press('Control+['); let order = (await all()).map((x) => x.type);
  assert.deepStrictEqual(order.slice(0, 2).sort(), ['arc', 'ellipse']);
  await page.keyboard.press('Control+]'); order = (await all()).map((x) => x.type);
  assert.deepStrictEqual(order.slice(-2).sort(), ['arc', 'ellipse']);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'markup-shapes.png') });
  await clear();

  // Clipboard: copy, cut, paste, duplicate; paste in place on several pages.
  await tool('b'); await t.drag('p1', [100, 100], [160, 140]); await tool('v');
  await page.keyboard.press('Control+c');
  const p = await t.at('p1', 300, 300); await page.mouse.move(p.x, p.y);
  await page.keyboard.press('Control+v');
  b = await bbox((await sel())[0]); near(b.x, 300); near(b.y, 300);
  await page.keyboard.press('Control+Shift+V'); b = await bbox((await sel())[0]); near(b.x, 100); near(b.y, 100);
  await page.keyboard.press('Control+d'); b = await bbox((await sel())[0]); near(b.x, 112);
  await page.keyboard.press('Control+x'); assert.strictEqual(await count(), 3);
  await page.keyboard.press('Control+a'); assert.strictEqual((await sel()).length, 3);
  await clear();
  await t.open('report');
  await page.evaluate(() => { SP.viewer.zoom(1); document.getElementById('view').scrollTop = 0; });
  await tool('b'); await t.drag('p1', [100, 100], [180, 150]); await page.keyboard.press('Control+c');
  await page.click('[data-menu="Edit"]'); await page.click('[data-cmd="edit.pastePages"]');
  await page.fill('#pipRange', '2-3'); await page.click('#pipGo');
  list = await all(); assert.strictEqual(list.length, 3);
  assert.deepStrictEqual(list.map((x) => x.page).sort(), ['p1', 'p2', 'p3']);
  list.forEach((x) => { near(x.pts[0][0], 100, 1); near(x.pts[0][1], 100, 1); });
  await undo(); assert.strictEqual(await count(), 1, 'paste on two pages is one undo step');
  await clear();
  await t.open('plan-a');
  await page.evaluate(() => { SP.viewer.zoom(1); document.getElementById('view').scrollTop = 0; });

  // Stamps, built in and your own.
  await tool('k'); await page.selectOption('#stampPick', '0'); await click(600, 520);
  m = await last(); assert.strictEqual(m.type, 'stamp'); assert.strictEqual(m.text, 'APPROVED');
  await page.fill('#stampNew', 'field check'); await page.click('#stampAdd'); await click(600, 560);
  assert.strictEqual((await last()).text, 'FIELD CHECK');
  assert.strictEqual(await page.evaluate(() => SP.pref('stamps').length), 1);

  // Counts: numbered, two sets, totals in the panel.
  await tool('n'); for (const x of [400, 430, 460]) await click(x, 80);
  await page.fill('#countName', 'Doors'); await page.click('#countAdd'); for (const x of [400, 430]) await click(x, 110);
  const totals = await page.evaluate(() => SP.markup.totals());
  assert.strictEqual(totals['Count 1'].total, 3); assert.strictEqual(totals.Doors.total, 2); assert.strictEqual(totals.Doors.pages.p1, 2);
  assert.deepStrictEqual((await all()).filter((x) => x.type === 'count' && x.data.set === 'Count 1').map((x) => x.data.num).sort(), [1, 2, 3]);
  if (await page.getAttribute('[data-panel="counts"]', 'data-collapsed') === 'true') await page.click('[data-panel="counts"] .panelHead');
  assert.strictEqual(await page.textContent('#countTable tr[data-set="Doors"] td:nth-child(3)'), '2');

  // Signature: the pad ignores a mouse, takes a pen.
  await tool('s'); await page.click('#sigOpen');
  const pad = await page.locator('#sigPad').boundingBox();
  await page.mouse.move(pad.x + 20, pad.y + 40); await page.mouse.down(); await page.mouse.move(pad.x + 200, pad.y + 80); await page.mouse.up();
  await page.click('#sigSave');
  assert.strictEqual(await page.evaluate(() => SP.pref('signature')), null, 'mouse is not a pen');
  await page.evaluate(() => {
    const c = document.getElementById('sigPad'), r = c.getBoundingClientRect();
    const send = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerType: 'pen', pointerId: 7, clientX: r.left + x, clientY: r.top + y, bubbles: true }));
    send('pointerdown', 20, 100); for (let i = 1; i <= 30; i++) send('pointermove', 20 + i * 10, 100 - 40 * Math.sin(i / 3)); send('pointerup', 320, 100);
  });
  await page.click('#sigSave');
  assert.ok(await page.evaluate(() => SP.pref('signature').strokes.length === 1));
  await click(600, 440);
  m = await last(); assert.strictEqual(m.type, 'signature'); b = await bbox(m); near(b.w, 140, 1);

  // Symbols, no scale: two clicks give the door its width.
  await page.evaluate(() => { SP.measure = undefined; });
  await tool('g'); await click(130, 400); await slow(); await click(184, 400);
  let s = await sel(); assert.strictEqual(s.length, 4, 'door parts'); assert.strictEqual(new Set(s.map((x) => x.group)).size, 1);
  let leaf = s.find((x) => x.type === 'line' && x.style.width === 2); near(Math.hypot(leaf.pts[1][0] - leaf.pts[0][0], leaf.pts[1][1] - leaf.pts[0][1]), 54);
  // With a known scale (1/4 inch = 1 foot is 48 real inches per paper inch, 2/3 inch per point): 3'-0" is 54 points.
  await page.evaluate(() => { SP.measure = { at: () => ({ perPt: 48 / 72, units: 'imperial', checked: true }), format: (i) => i.toFixed(1) + ' in' }; });
  const parse = await page.evaluate(() => [`3'-0"`, `36"`, `3' 6 1/2"`, '900mm', '1.2m', '3', 'abc'].map((x) => SP.markup.parseLength(x, 'imperial')));
  assert.deepStrictEqual(parse.slice(0, 3), [36, 36, 42.5]); near(parse[3], 35.433, 0.01); near(parse[4], 47.244, 0.01); assert.strictEqual(parse[5], 36); assert.strictEqual(parse[6], null);
  await tool('v'); await tool('g');
  await page.fill('[data-sym="w"]', "4'-0\""); await click(240, 420); await slow(); await click(300, 420);
  s = await sel(); leaf = s.find((x) => x.type === 'line' && x.style.width === 2);
  near(Math.abs(leaf.pts[1][1] - leaf.pts[0][1]), 72, 0.5, 'typed 4 ft at scale');
  await page.selectOption('#symPick', 'column'); await click(330, 250);
  s = await sel(); const col = s.find((x) => x.type === 'rect'); b = await bbox(col); near(b.w, 18, 0.5, '1 ft column');
  // Every symbol builds and draws.
  const built = await page.evaluate(() => ['door', 'ddoor', 'window', 'wall', 'stair', 'column', 'grid', 'table', 'toilet', 'north', 'section', 'detail'].map((k) => {
    const items = SP.markup.buildSymbol(k, 'p1', [100, 100], [200, 100]);
    return items.length > 0 && items.every((m) => SP.types.prims(m).length && m.pts.every((q) => q.every(Number.isFinite)));
  }));
  assert.ok(built.every(Boolean), 'symbols: ' + built);
  for (const [k, x, y] of [['ddoor', 250, 250], ['window', 90, 330], ['stair', 90, 570], ['toilet', 330, 300], ['table', 290, 360], ['north', 740, 60], ['section', 420, 380], ['detail', 500, 380], ['grid', 480, 250]]) {
    await page.selectOption('#symPick', k); await click(x, y); await slow();
    if (['ddoor', 'window', 'stair'].includes(k)) { await click(x + 70, y); await slow(); }
  }
  // Save the selection as a symbol and place it again.
  await page.selectOption('#symPick', 'detail'); await click(640, 450);
  await page.click('#symSave'); await page.fill('#symName', 'my bubble'); await page.click('#symDo');
  const before = await count(); await click(700, 450); assert.strictEqual(await count(), before + 4);
  await tool('v'); await click(640, 432); assert.strictEqual((await sel()).length, 4, 'symbol selects as a group');
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'markup-symbols.png') });

  if (process.env.SHOTS) {
    await page.selectOption('[data-f="cls"]', '').catch(() => {});
    await tool('g'); await page.selectOption('#symPick', 'door');
    await tool('t'); await t.drag('p1', [420, 300], [600, 330]); await page.keyboard.type('Editing a note on the page, long enough to wrap onto more lines');
    await page.screenshot({ path: path.join(process.env.SHOTS, 'markup-editor.png') }); await page.keyboard.press('Escape');
    await tool('g'); await page.screenshot({ path: path.join(process.env.SHOTS, 'markup-options.png') });
    await tool('v'); await click(450, 310);
    await page.screenshot({ path: path.join(process.env.SHOTS, 'markup-note.png') });
    await page.keyboard.press('Delete');
  }

  await tool('g'); await page.click('#optFold'); assert.strictEqual(await page.locator('#symPick').count(), 0, 'options fold');
  await page.click('#optFold'); assert.strictEqual(await page.locator('#symPick').count(), 1); await tool('v');

  // Kept after a reload.
  const kept = await count(); await page.waitForTimeout(900); await page.reload(); await page.waitForSelector('body[data-ready]');
  assert.strictEqual(await count(), kept);
  await t.done();

  // iPad with a finger: tap selects, a finger drag on empty paper scrolls instead of boxing.
  const i = await start({ width: 1024, height: 768, touch: true });
  await i.open('report');
  await i.page.evaluate(() => { SP.viewer.zoom(1.5); document.getElementById('view').scrollTop = 0; SP.markup.add([SP.markup.make('rect', 'p1', [[100, 100], [220, 100], [220, 180], [100, 180]])], false); });
  const cdp = await i.context.newCDPSession(i.page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const q = await i.at('p1', 100, 140);
  await touch('touchStart', q.x, q.y); await touch('touchEnd'); await i.page.waitForTimeout(100);
  assert.strictEqual(await i.page.evaluate(() => SP.selection.ids().length), 1, 'finger tap selects');
  const from = await i.at('p1', 300, 300);
  await touch('touchStart', from.x, from.y); for (let k = 1; k <= 5; k++) await touch('touchMove', from.x, from.y - k * 30); await touch('touchEnd');
  await i.page.waitForTimeout(100);
  near(await i.page.evaluate(() => document.getElementById('view').scrollTop), 150, 20, 'finger scroll');
  if (process.env.SHOTS) await i.page.screenshot({ path: path.join(process.env.SHOTS, 'markup-ipad.png') });
  // Hold, then drag: a finger draws a selection box.
  await i.page.evaluate(() => { SP.selection.set([]); document.getElementById('view').scrollTop = 0; });
  const c0 = await i.at('p1', 250, 200), c1 = await i.at('p1', 90, 90);
  await touch('touchStart', c0.x, c0.y); await i.page.waitForTimeout(600); await touch('touchMove', (c0.x + c1.x) / 2, (c0.y + c1.y) / 2); await touch('touchMove', c1.x, c1.y); await touch('touchEnd');
  await i.page.waitForTimeout(100);
  assert.strictEqual(await i.page.evaluate(() => SP.selection.ids().length), 1, 'finger box select');
  await i.done();
  console.log('markup: ok');
})().catch((e) => { console.error(e); process.exit(1); });
