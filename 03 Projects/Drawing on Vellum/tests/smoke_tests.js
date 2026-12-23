// Browser check of the test sheets: rain on a drawing and the sag of a strip, at three sizes.
// Run: node tests/smoke_tests.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, places, draw, show, inUse, signIn, layout, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const says = (p) => p.textContent('#testSays');
const test = (p) => p.evaluate(() => { const t = window.vellum.state.sheets.find((s) => s.rect.test); return t && JSON.parse(JSON.stringify({ id: t.id, letter: t.letter, kind: t.kind, name: t.name, strokes: t.strokes.length, rect: t.rect })); });
const pickKind = async (p, kind) => { await p.click('#chestOpen'); if (!(await p.isVisible(`[data-test="${kind}"]`))) await p.click('[data-drawer="Tests"]'); await p.click(`#chest [data-test="${kind}"]`); };

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await show(p);
    // A window sill in section: glass above, a gap, a level sill, the wall below
    for (const l of [[[0.46, 0.05], [0.46, 0.44]], [[0.36, 0.48], [0.8, 0.48]], [[0.4, 0.5], [0.4, 0.95]]]) await draw(d, l);
    await pickKind(p, 'rain');
    await p.waitForFunction(() => window.vellum.bench.live() && window.vellum.bench.live().sim.landed() > 40);
    let t = await test(p);
    assert.deepStrictEqual([t.kind, t.letter, t.name, t.rect.on, t.rect.see], ['sketch', null, 'Rain test', 'blank-A', true]);
    assert.ok(await p.isVisible('#testLayer') && await p.isVisible('#testBar'));
    await p.click('#testFold');
    assert.deepStrictEqual(await layout(p, '#testBar'), []);
    await p.waitForTimeout(1500);
    await shot(d, `${size}-1-rain`);
    await p.click('#testFold');
    const drops = await p.evaluate(() => { const c = document.querySelector('#testLayer'), a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i]) n++; return n; });
    assert.ok(drops > 2000, 'the rain is painted');
    await p.evaluate(() => window.vellum.bench.finish());
    t = await test(p);
    assert.ok(t.rect.test.result.pct > 1 && t.rect.test.result.apart, JSON.stringify(t.rect.test.result));
    assert.ok(/gets in, at \d place/.test(await says(p)), await says(p));
    const gap = await p.evaluate(() => { const s = window.vellum.inUse(), l = window.vellum.state.sheets.find((x) => x.rect.test).rect.test.result.leaks[0]; return [(l[0] - s.win.u0) / s.win.w, (l[1] - s.win.v0) / s.win.h]; });
    assert.ok(Math.abs(gap[0] - 0.46) < 0.05 && Math.abs(gap[1] - 0.46) < 0.05, `most of it at the gap under the glass: ${gap}`);
    await p.waitForFunction(() => document.querySelector('#testLayer').hidden);
    await shot(d, `${size}-2-wet`);
    // The dry mark is dragged to the other side of the glass: now there is nothing to keep it from the rain
    const dry = await p.evaluate(() => { const s = window.vellum.inUse(), q = window.vellum.state.sheets.find((x) => x.rect.test).rect.test.dry, r = window.vellum.screenRect(s), k = r.body.w / s.win.w; return [r.body.x + (q.u + q.w / 2 - s.win.u0) * k, r.body.y + (q.v + q.h / 2 - s.win.v0) * k + document.querySelector('#board').offsetTop, r.body.w]; });
    const count = (await inUse(p)).strokes.length;
    await p.mouse.move(dry[0], dry[1]); await p.mouse.down(); await p.mouse.move(dry[0] + dry[2] * 0.4, dry[1] - 20, { steps: 6 }); await p.mouse.up();
    await p.waitForFunction(() => window.vellum.bench.live() && window.vellum.bench.live().sim.apart === false);
    assert.strictEqual((await inUse(p)).strokes.length, count, 'dragging the mark draws nothing');
    // Drawing goes on under the film, and the rain starts again on the new drawing
    await p.evaluate(() => window.vellum.bench.finish());
    const key = (await test(p)).rect.test.result.key;
    await draw(d, [[0.5, 0.3], [0.7, 0.35]]);
    assert.deepStrictEqual([(await inUse(p)).strokes.length, (await test(p)).strokes], [count + 1, 0]);
    await p.waitForFunction((k) => window.vellum.bench.live() && !window.vellum.bench.live().done && window.vellum.bench.live().key !== k, key);
    ok(`rain falls on what is drawn, finds the gap, and follows the drawing (${size})`);

    // Sag: takes the place of the rain; the longest level line first, or the one that is tapped
    await pickKind(p, 'sag');
    assert.strictEqual(await p.evaluate(() => window.vellum.state.sheets.filter((s) => s.rect.test).length), 1);
    await p.waitForFunction(() => /^Sags .* over a .* span\./.test(document.querySelector('#testSays').textContent));
    const first = await says(p);
    await p.mouse.click(...(await places(p, [[0.6, 0.325]]))[0]);
    assert.strictEqual((await inUse(p)).strokes.length, count + 1, 'a tap on a line draws nothing');
    await p.waitForFunction((f) => document.querySelector('#testSays').textContent !== f, first);
    await p.click('#testFold');
    await p.selectOption('[data-set="mat"]', 'balsa'); await p.selectOption('[data-set="held"]', 'one'); await p.selectOption('[data-set="load"]', 'coin');
    assert.deepStrictEqual(await layout(p, '#testBar'), []);
    assert.ok(await p.$eval('[data-set="mat"] option[value="museum"]', (o) => o.disabled && /no figure/.test(o.textContent)));
    assert.deepStrictEqual(await p.evaluate(() => { const q = window.vellum.state.sheets.find((s) => s.rect.test).rect.test; return [q.mat, q.held, q.load]; }), ['balsa', 'one', 'coin']);
    await shot(d, `${size}-3-sag`);
    await p.click('#testFold');
    ok(`a line sags by the figures of its material (${size})`);

    if (size === 'tablet') {
      // Kept in the database as a sheet; not among the sheets, nor for the AI; gone with its drawing
      await signIn(p);
      await p.waitForFunction(() => !window.vellum.state.sheets.some((q) => q.dirty && q.updated));
      assert.strictEqual(fake.db.vl_sheets.get(t.id).rect.test.kind, 'sag');
      assert.deepStrictEqual(await p.evaluate(() => window.vellum.boardPackage().sheets.map((s) => s.sheet)), ['A']);
      assert.strictEqual((await p.textContent('#sheetCount')).trim(), '(2)');
      await p.evaluate(() => window.vellum.askDeleteSheet(window.vellum.inUse())); await p.click('#confirmYes');
      await p.waitForFunction(() => window.vellum.state.sheets.filter((s) => s.rect.deleted).length === 2);
      await p.waitForFunction(() => !window.vellum.state.sheets.some((q) => q.dirty && q.updated));
      assert.deepStrictEqual(fake.db.vl_sheets.get(t.id).rect.test, undefined);
      assert.ok(!(await p.isVisible('#testBar')));
      ok('a test is saved with its drawing, is not sent to the AI, and goes when the drawing is deleted');
    } else {
      await p.click('#testOff');
      await p.waitForFunction(() => document.querySelector('#testBar').hidden);
      assert.strictEqual((await inUse(p)).strokes.length, count + 1);
      // With “reduce motion” the answer comes at once
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await pickKind(p, 'rain');
      await p.waitForFunction(() => /%|Nothing gets in/.test(document.querySelector('#testSays').textContent));
      assert.ok((await test(p)).rect.test.result.n > 1000);
      assert.ok(!(await p.isVisible('#testLayer')));
    }
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
    await d.context.close();
  }));
});
