// Measure: scale reading, two-point check, regions, every dimension type, snapping, recompute. Run: node tests/measure.test.js [shot dir]
const { start, assert } = require('./harness');
const path = require('path');
(async () => {
  const shots = process.argv[2];
  const t = await start({ width: 1400, height: 900 });
  const page = t.page;
  const ev = (fn, arg) => page.evaluate(fn, arg);

  // Reading scales: known inputs, and things that are not scales.
  const read = await ev(() => ['SCALE: 1/4" = 1\'-0"', '3" = 1\'-0"', '1" = 20\'', '1 1/2"=1\'-0"', '1-1/2” = 1’-0”', 'SCALE 1:50', '1:1,000', 'N.T.S.', 'SCALE: NTS', 'NOT TO SCALE',
    'MEET AT 1:00 PM', 'ROOF 1:12 SLOPE', 'ELEV. 12\'-0"', 'POINTS'].map((s) => { const r = SP.measure.readScale(s); return r ? (r.nts ? 'nts' : [r.units, +(r.perPt * 72).toFixed(4)].join(' ')) : null; }));
  assert.deepStrictEqual(read, ['imperial 48', 'imperial 4', 'imperial 240', 'imperial 8', 'imperial 8', 'metric 50', 'metric 1000', 'nts', 'nts', 'nts', null, null, null, null]);
  const fmt = await ev(() => [SP.measure.format(144, 'imperial'), SP.measure.format(40.5, 'imperial'), SP.measure.format(6, 'imperial'), SP.measure.format(11.99, 'imperial'), SP.measure.format(100, 'metric'), SP.measure.format(20, 'metric'),
    ...["12'-0\"", '3\' 4 1/2"', '6"', '12', '3.5 m', '350cm', 'abc', ''].map((s) => { const r = SP.measure.parseLength(s, 'imperial'); return r ? +r.inches.toFixed(3) : null; })]);
  assert.deepStrictEqual(fmt, ["12'-0\"", "3'-4 1/2\"", '6"', "1'-0\"", '2.540 m', '508 mm', 144, 40.5, 6, 144, 137.795, 137.795, null, null]);

  await t.open('plan-a');
  const marks = () => ev(() => SP.store.markups().map((m) => ({ type: m.type, pts: m.pts, v: SP.measure.value(m) })));
  const last = async () => (await marks()).pop();
  const scales = () => ev(() => SP.store.get('page:p1').scales || []);
  const click = async (x, y, off) => { const p = await t.at('p1', x, y); await page.mouse.click(p.x + (off || 0), p.y + (off || 0)); await page.waitForTimeout(off === 0 ? 0 : 20); };
  const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= (tol || 0.01), `${a} is not ${b}`);

  // With no scale a dimension says so.
  await page.keyboard.press('d');
  assert.match(await page.textContent('.mbar'), /no scale yet/);
  await ev(async () => { await SP.measure.linework('p1'); });
  const found = await ev(() => SP.measure.linework('p1').then((d) => d.count));
  assert.ok(found > 30, 'linework points: ' + found);
  await click(72, 122, 3); await click(288, 122, 3); await click(180, 100);
  let m = await last();
  assert.strictEqual(m.type, 'dim'); assert.match(m.v.text, /on paper \(no scale\)/);
  assert.deepStrictEqual(m.pts.slice(0, 2), [[72, 122], [288, 122]], 'snapped to the ends of the PDF line');

  // Read from the page, then the two-point check.
  await page.click('[data-menu="Measure"]'); await page.click('[data-cmd="measure.read"]');
  await page.waitForSelector('[data-found]');
  assert.strictEqual(await page.getAttribute('[data-found]', 'data-found'), '1/4" = 1\'-0"');
  if (shots) await page.screenshot({ path: path.join(shots, 'm-read.png') });
  await page.click('[data-found] [data-m="check"]');
  assert.strictEqual((await scales())[0].checked, false);
  assert.match((await marks())[0].v.text, /^12'-0" \(unchecked\)$/, 'the dimension recomputes and is marked unchecked');
  await click(72, 122, 2); await click(288, 122, 2);
  await page.fill('#m-length', '10\'');
  assert.match(await page.textContent('#m-verdict'), /WARNING/);
  await page.fill('#m-length', '12\'-0"');
  assert.match(await page.textContent('#m-verdict'), /agree/);
  assert.doesNotMatch(await page.textContent('.dbody'), /null/);
  if (shots) await page.screenshot({ path: path.join(shots, 'm-check.png') });
  await page.click('[data-m="confirm"]');
  let s = await scales();
  assert.strictEqual(s.length, 1); assert.strictEqual(s[0].checked, true); near(s[0].perPt, 48 / 72, 1e-9);
  assert.strictEqual((await marks())[0].v.text, "12'-0\"");
  assert.strictEqual(await ev(() => SP.viewer.tool().id), 'dimension');

  // Linear horizontal on two wall corners (288 pt = 16'-0"), dragged like a Pencil.
  await page.click('.mbar [data-m="dir-h"]');
  await t.drag('p1', [72, 152], [360, 412]); await click(216, 135);
  m = await last(); assert.strictEqual(m.v.text, "16'-0\"");
  await page.click('.mbar [data-m="dir-v"]');
  await click(360, 152, 0); await click(360, 412, 0); await click(400, 280);
  m = await last(); near(m.v.inches, 260 * 2 / 3);
  await page.click('.mbar [data-m="dir-aligned"]');

  // Chain: three points, finish by clicking the last again, then place.
  await page.click('.mbar [data-m="chain"]');
  await click(72, 412); await click(130, 412); await click(360, 412); await click(360, 412); await click(200, 445);
  m = await last(); assert.strictEqual(m.type, 'dimchain'); assert.strictEqual(m.pts.length, 4);
  assert.strictEqual(m.v.text, "3'-2 11/16\" | 12'-9 5/16\""); near(m.v.inches, 192);

  // Angle at a wall corner, then the reflex side.
  await page.click('.mbar [data-m="angle"]');
  await click(72, 152); await click(360, 152); await click(72, 412); await click(110, 185);
  m = await last(); assert.strictEqual(m.v.text, '90°');
  await click(72, 152); await click(360, 152); await click(72, 412); await click(45, 130);
  m = await last(); assert.strictEqual(m.v.text, '270°');
  await page.keyboard.press('Control+z');

  // Radius: the door swing has centre (130,412) and radius 54 pt = 3'-0"; by centre, then by three points.
  await page.click('.mbar [data-m="radius"]');
  await click(130, 412); await click(130, 358); await click(185, 350);
  m = await last(); assert.strictEqual(m.v.text, 'R 3\'-0"');
  await page.click('.mbar [data-m="arc3"]');
  await click(130, 358); await click(130 + 54 * Math.sin(Math.PI / 6), 412 - 54 * Math.cos(Math.PI / 6)); await click(130 + 54 * Math.sin(Math.PI / 3), 412 - 54 * Math.cos(Math.PI / 3)); await click(230, 380);
  m = await last(); near(m.v.inches, 36, 0.5); near(m.pts[0][0], 130, 0.5); near(m.pts[0][1], 412, 0.5);
  await page.keyboard.press('Control+z');

  // Length, polyline and area.
  await page.keyboard.press('m');
  await click(72, 412); await click(360, 152);
  m = await last(); assert.strictEqual(m.type, 'mlength'); near(m.v.inches, Math.hypot(288, 260) * 2 / 3);
  await page.keyboard.press('Control+z');
  await page.click('.mbar [data-m="path"]');
  await click(440, 250); await click(512, 250); await click(512, 322);
  await page.keyboard.press('Backspace'); await click(512, 286); await page.keyboard.press('Enter');
  m = await last(); assert.strictEqual(m.type, 'mpath'); near(m.v.inches, 72, 0.05);
  await page.click('.mbar [data-m="area"]');
  await click(72, 152); await click(360, 152); await click(360, 412); await click(72, 412); await click(72, 152);
  m = await last(); assert.strictEqual(m.type, 'marea'); near(m.v.sqin, 288 * 260 * 4 / 9);
  assert.strictEqual(m.v.area, '231.1 sq ft'); assert.strictEqual(m.v.perimeter, "60'-10 11/16\""); near(m.v.inches, 2 * (288 + 260) * 2 / 3);
  const before = (await marks()).length;

  // Escape drops a half-made measurement; a cancelled pointer (pinch) adds no point.
  await click(400, 200); await page.keyboard.press('Escape');
  await ev(() => { const tl = SP.viewer.tool(); tl.down({ page: 'p1', pt: [400, 200], pointerType: 'touch' }); tl.cancel(); });
  assert.doesNotMatch(await page.textContent('.mbar'), /next corner/);
  assert.strictEqual((await marks()).length, before);

  // Moving or stretching a dimension changes its number; one undo goes back.
  const moved = await ev(() => {
    const d = SP.store.markups().find((x) => x.type === 'dim');
    const c = Object.assign({}, d, { pts: [d.pts[0], [d.pts[1][0] + 72, d.pts[1][1]], d.pts[2]] });
    SP.store.tx((tx) => tx.put('mk:' + d.id, c));
    const text = document.querySelector(`.mk[data-id="${d.id}"]`).textContent; SP.store.undo();
    return [text, document.querySelector(`.mk[data-id="${d.id}"]`).textContent];
  });
  assert.deepStrictEqual(moved, ["16'-0\"", "12'-0\""]);

  // A detail region with its own scale: drag it, type 1" = 1'-0", use unchecked. Inside it wins; outside keeps the page scale.
  await page.click('[data-menu="Measure"]'); await page.click('[data-cmd="measure.region"]');
  await t.drag('p1', [430, 130], [700, 340]);
  await page.fill('#m-typed', '1" = 1\'-0"');
  await page.click('.dbody button:has-text("Use unchecked")>>nth=-1');
  s = await scales(); assert.strictEqual(s.length, 2); assert.deepStrictEqual(s[1].rect.map(Math.round), [430, 130, 270, 210]);
  const at = await ev(() => [SP.measure.at('p1', [500, 200]).label, SP.measure.at('p1', [100, 200]).label, +SP.measure.toReal('p1', 72, [500, 200]).toFixed(6), +SP.measure.toReal('p1', 72, [10, 10]).toFixed(6)]);
  assert.deepStrictEqual(at, ['1" = 1\'-0"', '1/4" = 1\'-0"', 12, 48]);
  const poly = (await marks()).find((x) => x.type === 'mpath');
  assert.match(poly.v.text, /^1'-6" \(unchecked\)$/, 'the polyline inside the region now uses its scale');
  assert.match(await page.textContent('[data-panel="scale"]'), /unchecked/);

  // Calibrate the region to a different length: the measured value wins and is marked checked.
  await page.click(`[data-scale="${s[1].id}"] [data-m="check"]`);
  await click(440, 250); await click(512, 250);
  await page.fill('#m-length', '2\'');
  await page.click('[data-m="measured"]');
  s = await scales(); assert.strictEqual(s.length, 2); near(s[1].perPt, 24 / 72, 1e-6); assert.strictEqual(s[1].checked, true); assert.match(s[1].source, /text said/);

  // The list and its totals.
  await ev(() => SP.ui.run('measure.list'));
  assert.strictEqual(await page.locator('.mlist tr[data-id]').count(), before);
  assert.match(await page.textContent('[data-total="Total of areas"]'), /231\.1 sq ft/);
  assert.strictEqual((await ev(() => SP.measure.csv())).split('\r\n').length, before + 1);
  if (shots) await page.screenshot({ path: path.join(shots, 'm-list.png') });
  await page.locator('.dhead button').click();

  // Saved work comes back with its scales.
  await page.waitForTimeout(800); await page.reload(); await page.waitForSelector('body[data-ready]');
  assert.strictEqual((await scales()).length, 2); assert.strictEqual((await marks()).length, before);
  await page.keyboard.press('d');
  await page.waitForTimeout(300);
  await ev(() => SP.viewer.zoom(1.5));
  if (shots) { await page.mouse.move(600, 300); await page.screenshot({ path: path.join(shots, 'm-drawing.png') }); }

  // A rotated page: linework snaps in the turned coordinates.
  const turned = await ev(async () => {
    const p = SP.store.get('page:p1');
    SP.store.tx((tx) => tx.put('page:p1', Object.assign({}, p, { rotate: 90, w: p.h, h: p.w })));
    const d = await SP.measure.linework('p1');
    return [...d.cells.values()].flat().some(([x, y]) => Math.abs(x - 490) < 0.01 && Math.abs(y - 72) < 0.01);
  });
  assert.ok(turned, 'corner (72,122) turns to (490,72)');

  await t.done();

  // iPad, fingers only: taps place a dimension and run the two-point check; no tap falls through into the dialog.
  const pad = await start({ width: 820, height: 1180, touch: true });
  await pad.open('plan-a');
  const tap = async (x, y) => { const p = await pad.at('p1', x, y); await pad.page.touchscreen.tap(p.x, p.y); await pad.page.waitForTimeout(350); };
  await pad.page.tap('[data-tool="calibrate"]');
  await tap(72, 122); await tap(288, 122);
  await pad.page.fill('#m-length', "12'");
  await pad.page.tap('[data-m="measured"]');
  assert.strictEqual(await pad.page.evaluate(() => SP.store.get('page:p1').scales[0].checked), true);
  await tap(72, 152); await tap(360, 152); await tap(216, 135);
  assert.deepStrictEqual(await pad.page.evaluate(() => SP.store.markups().map((m) => SP.measure.value(m).text)), ["16'-0\""]);
  await pad.page.tap('[data-tool="measure"]'); await pad.page.tap('.mbar [data-m="area"]');
  await tap(72, 152); await tap(360, 152); await tap(360, 412);
  if (shots) await pad.page.screenshot({ path: path.join(shots, 'm-ipad.png') });
  await pad.page.tap('.mbar [data-m="finish"]');
  assert.strictEqual(await pad.page.evaluate(() => SP.store.markups().length), 2);
  await pad.done(); console.log('measure: ok');
})().catch((e) => { console.error(e); process.exit(1); });
