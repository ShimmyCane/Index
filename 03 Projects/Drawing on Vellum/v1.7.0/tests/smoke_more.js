// Browser check of 1.4.0 and 1.5.0: Redo and every tool in the toolchest, keeping a measurement with ✓, dimensions that scale with the view,
// and several animations at once (each in its own 3-D view). Stand-in database, no sign-in. Run: node tests/smoke_more.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, draw, show, take, redo, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const LOOP = [[0.2, 0.5], [0.3, 0.2], [0.7, 0.2], [0.8, 0.5], [0.7, 0.8], [0.3, 0.8], [0.21, 0.52]];
const strokes = (p) => p.evaluate(() => vellum.inUse().strokes.map((q) => q.tool || 'pen'));
const visible = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); return !!e && !e.hidden && e.getBoundingClientRect().width > 0; }, sel);
const newView = async (p) => { await p.evaluate(() => vellum.addView()); await p.waitForFunction(() => vellum.inUse().kind === 'view'); };

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await show(p);
    // ---- Redo and the toolchest
    await draw(d, LOOP);
    assert.strictEqual((await strokes(p)).length, 1, 'a stroke is drawn');
    await p.click('#undoStroke');
    assert.deepStrictEqual(await strokes(p), [], 'undo takes the stroke back');
    assert.strictEqual(await p.evaluate(() => document.querySelector('#redoStroke').disabled), false, 'Redo is there after an undo');
    assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll('#toolRows button')].filter((b) => b.getBoundingClientRect().width).map((b) => b.querySelector('small').textContent)),
      ['Pencil', 'Move', 'Erase', 'Talk', 'Undo', 'Fit', 'Tools'], 'the few buttons on the board');
    await p.click('#chestOpen');
    const found = [];
    for (const group of await p.evaluate(() => VL.tools.GROUPS)) {
      if (!(await p.$(`[data-drawer="${group}"][aria-expanded="true"]`))) await p.click(`[data-drawer="${group}"]`);
      found.push(...await p.$$eval('#chest [data-pick]', (l) => l.map((b) => b.dataset.pick)));
    }
    assert.deepStrictEqual(found.sort(), await p.evaluate(() => Object.keys(VL.tools.TOOLS).sort()), 'every tool is in the toolchest');
    assert.ok(await visible(p, '#chest #redoStroke') && await visible(p, '#chest #insertOpen'), 'Redo and Insert are in it too');
    await shot(d, `chest_${size}`);
    await p.click('#redoStroke');
    assert.strictEqual((await strokes(p)).length, 1, 'Redo puts the stroke back');
    assert.strictEqual(await p.evaluate(() => document.querySelector('#redoStroke').disabled), true, 'nothing left to redo');
    await p.click('#undoStroke');
    await p.keyboard.press('Control+Shift+Z');
    assert.strictEqual((await strokes(p)).length, 1, 'Ctrl+Shift+Z redoes');
    await p.click('#undoStroke');
    await draw(d, LOOP.map(([a, b]) => [b, a]));
    assert.strictEqual(await p.evaluate(() => document.querySelector('#redoStroke').disabled), true, 'a new stroke clears what Redo could put back');
    await p.click('#undoStroke');
    await take(p, 'tri');
    assert.strictEqual(await p.evaluate(() => vellum.tool()), 'tri', 'a tool from the toolchest is in the hand');
    await p.click('[data-tool="pencil"]');
    // ---- keep a measurement with ✓
    await take(p, 'scale');
    await draw(d, [[0.25, 0.3], [0.75, 0.7]]);
    assert.strictEqual(await visible(p, '#measureOk'), true, 'after measuring, ✓ shows');
    assert.strictEqual((await strokes(p)).length, 0, 'the reading is not yet in the drawing');
    await p.click('[data-tool="pencil"]');
    assert.strictEqual(await visible(p, '#measureOk'), true, 'the reading stays while another tool is in the hand');
    await p.click('#measureOk');
    assert.deepStrictEqual(await strokes(p), ['scale'], '✓ keeps it in the drawing');
    assert.strictEqual(await visible(p, '#measureOk'), false, 'and ✓ goes away');
    await p.click('#undoStroke');
    assert.deepStrictEqual(await strokes(p), [], 'Undo takes a kept measurement off');
    await redo(p);
    assert.deepStrictEqual(await strokes(p), ['scale'], 'and Redo puts it back');
    // a dimension is not a part for the AI and not a strip for the sag test
    assert.strictEqual(await p.evaluate(() => vellum.boardPackage().sheets.length), 0, 'a measurement alone is not sent to the AI');
    // ---- dimensions scale with the view
    if (size === 'laptop') {
      await take(p, 'scale');
      await draw(d, [[0.2, 0.4], [0.6, 0.4]]);
      const one = await p.evaluate(() => vellum.measureTag().w);
      await p.evaluate(() => { vellum.state.view.z *= 2; vellum.draw(); });
      await p.waitForTimeout(60);
      const two = await p.evaluate(() => vellum.measureTag().w);
      assert.ok(Math.abs(two / one - 2) < 0.04, `the tag doubles when the view doubles: ${one} then ${two}`);
      await p.evaluate(() => { vellum.state.view.z /= 2; vellum.draw(); });
      await p.click('#measureOk');
    }
    await shot(d, `${size}-1-more`);
    // ---- several animations, each in its own 3-D view
    await p.click('[data-tool="pencil"]');
    const views = [];
    for (let i = 0; i < 4; i++) { await newView(p); views.push(await p.evaluate(() => vellum.inUse().id)); }
    await p.evaluate(() => { vellum.state.active = vellum.state.sheets[0].id; vellum.fit(vellum.state.sheets); });
    await p.waitForTimeout(150);
    await p.evaluate((id) => { vellum.state.active = id; vellum.draw(); }, views[0]);
    await p.click('#animOpen');
    await p.waitForFunction(() => document.querySelectorAll('.animPanel').length === 1);
    for (const id of views.slice(1, 3)) await p.evaluate((v) => vellum.openAnim(v), id);
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.animPanel').length), 3, 'three animations at once');
    assert.strictEqual(await p.evaluate(() => vellum.anims().size), 3);
    await p.evaluate((v) => vellum.openAnim(v), views[3]);
    await p.waitForFunction(() => document.body.innerText.includes('Up to 3 animations'));
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.animPanel').length), 3, 'a fourth is refused, with a reason');
    // the second one shows a different track
    await p.evaluate((id) => { vellum.state.active = id; vellum.draw(); }, views[1]);      // its controls show while its view is in use
    await p.waitForFunction(() => document.querySelectorAll('.animPanel')[1].querySelector('.animTrack').offsetParent !== null);
    await p.locator('.animPanel').nth(1).locator('.animTrack').selectOption({ index: 1 });
    const tracks = await p.evaluate(() => vellum.anims().size);
    assert.strictEqual(tracks, 3);
    const moving = async () => { const a = await p.$$eval('.animSlider', (els) => els.map((e) => e.value)); await p.waitForTimeout(700); const b = await p.$$eval('.animSlider', (els) => els.map((e) => e.value)); return a.map((x, i) => x !== b[i]); };
    // off the screen an animation waits, so frame the three views before asking whether they all play
    await p.evaluate((ids) => { vellum.fit(vellum.state.sheets.filter((q) => ids.includes(q.id))); }, views.slice(0, 3));
    await p.waitForTimeout(200);
    assert.deepStrictEqual(await moving(), [true, true, true], 'all three play at the same time');
    await shot(d, `${size}-2-three`);
    // closing one frees its place
    await p.evaluate((id) => { vellum.state.active = id; vellum.draw(); }, views[0]);
    await p.locator('.animPanel').nth(0).locator('.animClose').click();
    await p.waitForFunction(() => document.querySelectorAll('.animPanel').length === 2);
    await p.evaluate((v) => vellum.openAnim(v), views[3]);
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.animPanel').length), 3, 'a closed one frees its place');
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
    ok(`redo, the toolchest, ✓ keeps a measurement, and three animations at once (${size})`);
    await d.context.close();
  }));
});
