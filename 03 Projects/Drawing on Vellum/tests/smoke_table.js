// Browser check of the table, the tools on it, the toolchest and my own five buttons, at three sizes.
// Run: node tests/smoke_table.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, inUse, layout, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const held = (p) => p.evaluate(() => window.vellum.tool());
// Where a tool lies, on the page.
const lies = (p, id) => p.evaluate((id) => { const V = window.VL, v = window.vellum.state.view, t = window.vellum.table(), top = document.querySelector('#board').offsetTop; const c = V.table.chestAt(t), [, x, y] = id === 'chest' ? [0, c.x + 60, c.y + 80] : V.table.spots(t).find((q) => q[0] === id); return [(x + 24 - v.x) * v.z, (y + 3 - v.y) * v.z + top]; }, id);
const edges = (p) => p.evaluate(() => { const t = window.vellum.table(), v = window.vellum.state.view, b = document.querySelector('#board'); return [(t.x0 - v.x) * v.z, (t.y0 - v.y) * v.z, b.clientWidth - (t.x1 - v.x) * v.z, b.clientHeight - (t.y1 - v.y) * v.z].every((n) => n >= 0); });
// Fit shows the sheets; pressed again, the whole table.
const whole = async (p) => { for (let i = 0; i < 2 && (!i || !(await edges(p))); i++) { await p.click('#fit'); await p.waitForTimeout(80); } };

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await shot(d, `${size}-1-new`);
    assert.deepStrictEqual(await layout(p, '#toolRows'), []);
    // Fit: every sheet, and pressed again the whole table with its edges
    await whole(p);
    assert.ok(await edges(p), 'all four edges show');
    await shot(d, `${size}-2-table`);
    // Pick a pencil up from the table; its place is empty until it is put back
    await p.mouse.click(...await lies(p, 'b2'));
    assert.strictEqual(await held(p), 'b2');
    assert.strictEqual(await p.getAttribute('[data-tool="pencil"]', 'aria-pressed'), 'false');
    assert.deepStrictEqual([await p.getAttribute('#chestOpen', 'aria-pressed'), await p.textContent('#chestOpen small')], ['true', await p.evaluate(() => window.VL.tools.TOOLS.b2.short)], 'the 🧰 button shows what is in the hand');
    await p.mouse.click(...await lies(p, 'b2'));
    assert.strictEqual(await held(p), 'pencil');
    await p.mouse.click(...await lies(p, 'chest'));
    assert.ok(await p.isVisible('#chest'), 'the toolchest on the table opens the drawers');
    assert.deepStrictEqual(await layout(p, '#chest'), []);
    await shot(d, `${size}-3-chest`);
    // None of my buttons on the board: they are for full screen
    await p.click('[data-drawer="Pens"]');
    await p.click('[data-keep="marker"]');
    assert.strictEqual(await p.textContent('[data-keep="marker"]'), '✓ In full screen');
    assert.strictEqual(await p.$$eval('#myTools [data-own]', (l) => l.length), 0);
    await p.click('[data-keep="bold"]');
    assert.deepStrictEqual(await p.evaluate(() => window.VL.tools.own(window.vellum.prefs.mine)), ['hb', 'b2', 'tri', 'shield', 'marker'], 'bold was mine already, so it comes off');
    await p.click('[data-pick="bold"]');
    assert.deepStrictEqual([await held(p), await p.isVisible('#chest')], ['bold', false]);
    if (size !== 'laptop') { assert.deepStrictEqual([d.errors, fake.problems], [[], []]); await d.context.close(); return; }
    ok('the table, its edges, picking up, the toolchest and choosing my own buttons, at three sizes');

    // The line each tool leaves
    await show(p);
    await draw(d, [[0.1, 0.1], [0.4, 0.1]]);
    await p.keyboard.press('3');                    // the triangle draws with the pen last held
    await draw(d, [[0.1, 0.2], [0.4, 0.215]]);
    let s = await inUse(p);
    assert.deepStrictEqual(s.strokes.map((q) => q.tool), ['bold', 'bold']);
    assert.strictEqual(s.strokes[1].pts.length, 2);
    assert.strictEqual(s.strokes[1].pts[0][1], s.strokes[1].pts[1][1], 'the triangle makes it level');
    await p.evaluate(() => window.vellum.pick('curve'));
    await draw(d, [[0.1, 0.4], [0.2, 0.3], [0.3, 0.42], [0.4, 0.3]]);
    await p.click('[data-tool="pencil"]');
    await draw(d, [[0.6, 0.1], [0.9, 0.1]]);
    s = await inUse(p);
    assert.deepStrictEqual([s.strokes[2].tool, s.strokes[3].tool], ['bold', undefined], 'the red pencil leaves lines as it always did');
    await p.evaluate(() => window.vellum.pick('scale'));
    await draw(d, [[0.1, 0.7], [0.35, 0.7]]);
    assert.strictEqual((await inUse(p)).strokes.length, 4, 'measuring draws nothing');
    await shot(d, 'laptop-4-tools');
    ok('pens, triangle and French curve leave their own lines; the scale only reads');

    // Rubbing out leaves a ghost; with the shield laid down only what shows through an opening goes; the brush clears the ghosts
    await p.click('[data-tool="erase"]');
    await draw(d, [[0.75, 0.05], [0.75, 0.15]]);
    await p.keyboard.press('4');                    // the shield goes down; the eraser stays in the hand
    assert.deepStrictEqual([await held(p), await p.evaluate(() => window.vellum.shield.isDown())], ['erase', true]);
    // Where a point of the plate is on the page (the plate is 100 across), and a place on the sheet
    const plate = (x, y) => p.evaluate(([x, y]) => { const s = window.vellum.inUse(), r = window.vellum.screenRect(s).body, S = window.VL.shield, q = S.out(S.place(window.vellum.shield.lying(), s.win), [x, y]), k = r.w / s.win.w; return [r.x + (q[0] - s.win.u0) * k, r.y + (q[1] - s.win.v0) * k + document.querySelector('#board').offsetTop]; }, [x, y]);
    const [slot, grab, [target]] = [await plate(-5, -19), await plate(0, -11), await places(p, [[0.25, 0.1]])];
    await p.mouse.move(...grab); await p.mouse.down(); await p.mouse.move(grab[0] + target[0] - slot[0], grab[1] + target[1] - slot[1], { steps: 8 }); await p.mouse.up();
    assert.ok(Math.hypot(...(await plate(-5, -19)).map((v, i) => v - target[i])) < 2, 'the metal drags it, and the long slot is over the line');
    assert.strictEqual((await inUse(p)).strokes.length, 3, 'moving the shield rubs nothing out');
    // The Pencil starts on the metal and sweeps down across the slot: it rubs, and the plate stays where it is
    const lay = await p.evaluate(() => window.vellum.shield.lying()), [from, to] = await places(p, [[0.25, 0.05], [0.25, 0.14]]);
    const pen = (type, q, more) => d.cdp.send('Input.dispatchMouseEvent', Object.assign({ type, x: q[0], y: q[1], button: 'left', pointerType: 'pen' }, more));
    await pen('mousePressed', from, { buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 12; i++) await pen('mouseMoved', from.map((v, k) => v + (to[k] - v) * i / 12), { buttons: 1 });
    await pen('mouseReleased', to, { buttons: 0, clickCount: 1 });
    assert.deepStrictEqual(await p.evaluate(() => window.vellum.shield.lying()), lay);
    await shot(d, 'laptop-5-shield');
    s = await inUse(p);
    assert.deepStrictEqual([s.strokes.length, s.rect.wear.e, s.rect.wear.g.length], [4, 2, 2], 'one line went, one is in two pieces');
    assert.strictEqual(new Set(s.strokes.map((q) => q.id)).size, 4);
    await shot(d, 'laptop-5-ghosts');
    await p.keyboard.press('4');                    // and up again
    assert.strictEqual(await p.evaluate(() => window.vellum.shield.isDown()), false);
    await p.evaluate(() => window.vellum.pick('brush'));
    await draw(d, [[0.6, 0.1], [0.9, 0.1]]); await draw(d, [[0.25, 0.05], [0.25, 0.14]]);
    s = await inUse(p);
    assert.deepStrictEqual([s.rect.wear.e, s.rect.wear.g.length, s.strokes.length], [2, 0, 4]);
    ok('rubbing out ages the sheet and leaves ghosts, which the brush sweeps away');

    // The table grows as a sheet nears its edge, and draws back; carrying a sheet counts as use
    await whole(p);
    await p.click('[data-tool="pencil"]');
    const edge = await p.evaluate(() => window.vellum.table().x1);
    const title = () => p.evaluate(() => { const r = window.vellum.screenRect(window.vellum.inUse()); return [r.x + r.w * 0.45, r.y + r.bar / 2 + document.querySelector('#board').offsetTop]; });
    let a = await title();
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] + 640, a[1] + 100, { steps: 8 });
    await p.waitForFunction((e) => window.vellum.table().x1 > e + 40, edge);
    await shot(d, 'laptop-6-grown');
    await p.mouse.up();
    assert.strictEqual((await inUse(p)).rect.wear.m, 1);
    a = await title();
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] - 640, a[1] - 100, { steps: 8 }); await p.mouse.up();
    await p.waitForFunction((e) => window.vellum.table().x1 === e, edge);
    ok('the table grows for a sheet near its edge and draws back when it leaves');

    // The surface, and what is kept after a reload
    await p.click('#gear');
    await p.click('[data-surface="maple"]');
    assert.strictEqual(await p.getAttribute('[data-surface="maple"]', 'aria-pressed'), 'true');
    await p.click('#closeDrawer');
    await shot(d, 'laptop-7-maple');
    await p.waitForTimeout(500);
    await p.reload();
    await p.waitForFunction(() => window.vellum && window.vellum.state.sheets.length);
    assert.deepStrictEqual(await p.evaluate(() => [window.vellum.prefs.table, window.vellum.prefs.mine, window.vellum.inUse().strokes.length]), ['maple', ['hb', 'b2', 'tri', 'shield', 'marker'], 4]);
    ok('the surface and my five tools are kept on this device');
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
  }));
});
