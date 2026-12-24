// Browser check of the two sides of a sheet and of lifting a stack, on two devices with a stand-in database.
// Run: node tests/smoke_layers.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, inUse, signIn, layout, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const settled = (p) => p.waitForFunction(() => !window.vellum.layers.busy());

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await show(p);
    await draw(d, [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8]]);
    const lines = JSON.stringify((await inUse(p)).strokes);
    // Over it goes: only shading there, mirrored, and the lines are not touched
    assert.ok(!(await p.isVisible('#flipOpen')), 'no flip button on the sheet until it is turned over');
    await p.click('#gear');
    await p.click('#flipSheet');                 // Shade the back is in ⚙️
    assert.ok(!(await p.isVisible('#drawer')));
    await settled(p);
    assert.ok(await p.isVisible('#flipBar'));
    assert.deepStrictEqual(await layout(p, '#flipBar'), []);
    await p.click('[data-shade="brick"]');
    await draw(d, [[0.1, 0.5], [0.3, 0.5]]);
    let s = await inUse(p);
    assert.strictEqual(JSON.stringify(s.strokes), lines);
    assert.deepStrictEqual([s.rect.back.length, s.rect.back[0].c], [1, 'brick']);
    const share = (u) => (u - s.win.u0) / s.win.w;
    assert.ok(Math.abs(share(s.rect.back[0].pts[0][0]) - 0.9) < 0.02, 'put on the left of the back, it is at the right of the front');
    await draw(d, [[0.5, 0.6], [0.7, 0.6]]);
    await p.click('#undoStroke');
    s = await inUse(p);
    assert.deepStrictEqual([s.rect.back.length, JSON.stringify(s.strokes) === lines], [1, true], 'Undo on the back takes the last shading');
    // the eraser on the back: the shading goes, the line under it stays
    await draw(d, [[0.2, 0.15], [0.2, 0.3]]);
    await p.click('[data-tool="erase"]');
    await draw(d, [[0.2, 0.1], [0.2, 0.35]]);
    s = await inUse(p);
    assert.deepStrictEqual([s.rect.back.length, JSON.stringify(s.strokes) === lines], [1, true]);
    await p.click('[data-tool="pencil"]');
    await shot(d, `${size}-1-back`);
    await p.click('#flipDone');
    await settled(p);
    assert.ok(!(await p.isVisible('#flipBar')));
    await draw(d, [[0.3, 0.9], [0.6, 0.9]]);
    assert.deepStrictEqual([(await inUse(p)).strokes.length, (await inUse(p)).rect.back.length], [2, 1], 'from the front the pencil draws lines again');
    await shot(d, `${size}-2-front`);

    // Two layers over it, lifted apart; a tap takes a layer up
    await p.evaluate(() => { for (let i = 0; i < 2; i++) { const a = window.vellum.state.sheets[0], s = window.vellum.addSheet(); window.vellum.layOver(s, a); } });
    await draw(d, [[0.3, 0.4], [0.7, 0.5]]);
    await p.evaluate(() => document.querySelector('#liftSheets').click());
    await p.waitForFunction(() => window.vellum.layers.raised()); await settled(p);
    assert.deepStrictEqual(await layout(p, '#liftBar'), []);
    await shot(d, `${size}-3-lift`);
    const spots = await p.evaluate(() => {              // a place where only that layer is under the finger, for each of the three
      const top = document.querySelector('#board').offsetTop, out = {}, b = document.querySelector('#board');
      for (let y = 8; y < b.clientHeight; y += 6) for (let x = 8; x < b.clientWidth; x += 6) { const s = window.vellum.layers.layerAt(x, y); if (s && document.elementFromPoint(x, y + top) === b) (out[s.letter] = out[s.letter] || []).push([x, y + top]); }
      return Object.fromEntries(Object.entries(out).map(([k, l]) => [k, l[l.length >> 1]]));
    });
    assert.deepStrictEqual(Object.keys(spots).sort(), ['A', 'B', 'C']);
    const before = await p.evaluate(() => window.vellum.state.sheets.map((s) => s.strokes.length));
    await p.mouse.click(...spots.B);
    await p.waitForFunction(() => !window.vellum.layers.raised());
    assert.strictEqual((await inUse(p)).letter, 'B');
    assert.deepStrictEqual(await p.evaluate(() => window.vellum.state.sheets.map((s) => s.strokes.length)), before, 'a lifted stack is not drawn on');
    if (size === 'tablet') {
      // Saying what a sheet is moves its origin: the shading and a picture on it stay where they were on the paper
      await p.evaluate(() => { const q = window.vellum.state.sheets[0]; window.vellum.state.active = q.id; q.rect.pics = [{ id: 'pc', u: q.win.u0 + 5, v: q.win.v0 + 5, w: 6, h: 4 }]; });
      const spot = () => p.evaluate(() => { const q = window.vellum.state.sheets[0], f = (u, v) => [(u - q.win.u0) / q.win.w, (v - q.win.v0) / q.win.h], b = q.rect.back[0].pts[0]; return { kind: q.kind, v0: q.win.v0, at: [...f(b[0], b[1]), ...f(q.rect.pics[0].u, q.rect.pics[0].v), ...f(q.strokes[0].pts[0][0], q.strokes[0].pts[0][1])] }; });
      const was = await spot();
      await p.evaluate(() => { const k = document.querySelector('#define'); k.value = 'front'; k.dispatchEvent(new Event('change', { bubbles: true })); });
      await p.waitForFunction(() => window.vellum.state.sheets[0].kind === 'front');
      const now = await spot();
      assert.notStrictEqual(now.v0, was.v0, 'the origin did move');
      const shift = [now.at[4] - was.at[4], now.at[5] - was.at[5]];
      now.at.forEach((n, i) => assert.ok(Math.abs(n - was.at[i] - shift[i % 2]) < 0.002, `${JSON.stringify(was)} ${JSON.stringify(now)}`));
      ok('saying what a sheet is keeps its shading and pictures under its lines');
    }
    if (size === 'laptop') {
      // On another device: the shading comes along; and V0.12's fields are untouched
      await signIn(p);
      await p.waitForFunction(() => !window.vellum.state.sheets.some((q) => q.dirty && q.updated));
      const row = fake.db.vl_sheets.get('blank-A');
      assert.deepStrictEqual([row.rect.back.length, row.strokes.length], [1, 2]);
      assert.ok(/^data:image\/jpeg/.test(row.preview));
      const other = await device(browser, 820, 1180, fake);
      await signIn(other.page);
      await other.page.waitForFunction(() => { const q = window.vellum.state.sheets.find((x) => x.id === 'blank-A'); return q && (q.rect.back || []).length === 1; });
      // both shade at the same time: both are kept
      for (const [t, id] of [[p, 'here'], [other.page, 'there']]) await t.evaluate((id) => { const q = window.vellum.state.sheets.find((x) => x.id === 'blank-A'); window.vellum.state.active = 'blank-A'; window.VL.marks.shade(q, { id, c: 'sky', w: 1, pts: [[0, 0], [2, 2]] }); q.dirty = true; q.updated = new Date().toISOString(); }, id);
      await other.page.evaluate(() => { window.vellum.fit([window.vellum.inUse()]); });
      await other.page.waitForFunction(() => !window.vellum.state.sheets.find((x) => x.id === 'blank-A').partial);
      await other.page.evaluate(() => window.vellum.syncSheets()); await p.evaluate(() => window.vellum.syncSheets());
      assert.deepStrictEqual(fake.db.vl_sheets.get('blank-A').rect.back.map((b) => b.id).sort().slice(-2).sort(), ['here', 'there'].sort());
      assert.deepStrictEqual(other.errors, []);
      ok('the shading goes to the database and to another device, and two devices keep both');
    }
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
    ok(`flip, shade, rub out, undo, lift and choose a layer (${size})`);
    await d.context.close();
  }));
});
