// A PDF brought in, flipped, traced, pulled out and scaled. Run: node tests/smoke_prints.js [screenshot dir]
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const P = require('./page.js');

const sheet = (n) => `<section style="width:11in;height:8in;page-break-after:always;font:40px sans-serif;border:3px solid #000;box-sizing:border-box;padding:40px">SHEET ${n}<div style="width:4in;height:3in;border:6px solid #000;margin-top:40px"></div></section>`;

P.run(async (browser) => {
  const shot = P.shooter(process.argv[2]);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vl-pdf-')), 'Made up set.pdf');
  const maker = await browser.newPage();
  await maker.setContent(`<style>body{margin:0}@page{size:11in 8.5in;margin:0.2in}</style>${[1, 2, 3, 4].map(sheet).join('')}`);
  await maker.pdf({ path: file, preferCSSPageSize: true });
  await maker.close();

  for (const [name, [w, h]] of Object.entries(P.SIZES)) {
    const d = await P.device(browser, w, h, P.fakeDatabase()), { page } = d;
    await page.setInputFiles('#printFile', file);
    await page.waitForFunction(() => window.vellum.state.sheets.some((s) => s.rect.set), null, { timeout: 60000 });
    const state = () => page.evaluate(() => { const v = window.vellum, set = v.state.sheets.find((s) => s.rect.set), u = v.inUse(); return JSON.parse(JSON.stringify({ at: set.rect.set.at, pages: set.rect.set.pages, win: set.win, letter: set.letter, inUse: { letter: u.letter, leaf: u.rect.leaf || '', strokes: u.strokes.length, pics: (u.rect.pics || []).length }, traces: v.state.sheets.filter((s) => s.rect.leaf).map((s) => ({ letter: s.letter, n: s.strokes.length, x: s.strokes.length ? s.strokes[0].pts[0][0] : null })) })); });
    let s = await state();
    assert.strictEqual(s.pages.length, 4);
    assert.ok(Math.abs(s.pages[0].w - 11) < 0.1 && Math.abs(s.pages[0].h - 8.5) < 0.1, JSON.stringify(s.pages[0]));
    await page.waitForSelector('#printBar:not([hidden])');
    await page.waitForTimeout(500);
    await shot(d, `${name}-1-set`);

    await P.show(page);
    await P.draw(d, [[0.3, 0.3], [0.6, 0.4]]);                     // drawing on a print lays trace over it
    s = await state();
    assert.strictEqual(s.inUse.leaf, s.pages[0].id);
    assert.strictEqual(s.inUse.strokes, 1);
    await page.click('#printNext');
    s = await state();
    assert.strictEqual(s.at, 1);
    assert.strictEqual(s.inUse.leaf, '', 'page 2 has no trace, so the set is in use');
    assert.strictEqual(await page.evaluate(() => window.vellum.hit(...(() => { const r = window.vellum.screenRect(window.vellum.inUse()); return [r.body.x + r.w / 2, r.body.y + r.h / 2]; })()).sheet.rect.leaf || ''), '', 'the other trace is not there to touch');
    await page.click('#printTrace');
    await P.draw(d, [[0.4, 0.6], [0.7, 0.6]]);
    s = await state();
    assert.deepStrictEqual(s.traces.map((t) => [t.letter, t.n]), [[`${s.letter}1`, 1], [`${s.letter}2`, 1]]);
    await shot(d, `${name}-2-trace`);

    const x = s.traces[1].x;
    await page.selectOption('#printScale', '48');
    s = await state();
    assert.strictEqual(s.pages[1].k, 48);
    assert.ok(Math.abs(s.traces[1].x - x * 48) < 0.5, 'the line stays put on the page');
    await page.click('#printPrev');
    s = await state();
    assert.strictEqual(s.inUse.leaf, s.pages[0].id);
    await page.click('#printPull');
    await page.waitForFunction(() => (window.vellum.inUse().rect.pics || []).length === 1);
    s = await state();
    assert.strictEqual(s.inUse.pics, 1);
    await page.waitForTimeout(400);
    await shot(d, `${name}-3-pulled`);

    // snip two details off page 1
    await page.evaluate(() => { const v = window.vellum, set = v.state.sheets.find((q) => q.rect.set); v.state.active = set.id; v.fit([set]); v.draw(); });
    await page.waitForSelector('#printBar:not([hidden])');
    await page.click('#printSnip');
    await page.waitForSelector('#snipPad:not([hidden])');
    for (const [n, a, b] of [[1, 0.1, 0.3], [2, 0.4, 0.55]]) {
      const box = await page.locator('#snipPad').boundingBox();
      await page.mouse.move(box.x + box.width * a, box.y + box.height * a);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * b, box.y + box.height * b, { steps: 4 });
      await page.mouse.up();
      await page.waitForFunction((want) => window.vellum.state.sheets.filter((q) => q.rect.snip).length === want, n);
    }
    await page.click('#printSnip');
    assert.strictEqual(await page.isHidden('#snipPad'), true);
    await page.evaluate(() => { const v = window.vellum; v.fit(v.state.sheets.filter((q) => q.rect.set)); v.draw(); });
    await page.waitForTimeout(900);
    await shot(d, `${name}-5-snips`);

    await page.evaluate(() => window.vellum.rest());
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForFunction(() => window.vellum && window.vellum.state.sheets.some((q) => q.rect.set));
    await page.evaluate(() => { const v = window.vellum; v.fit([v.state.sheets.find((q) => q.rect.set)]); });
    await page.waitForTimeout(800);
    await shot(d, `${name}-4-reloaded`);
    assert.deepStrictEqual(await P.layout(page, '#printBar'), []);
    assert.deepStrictEqual(d.errors, []);
    await d.context.close();
    P.ok(name);
  }

  // A long set: 23 pages become stacks of 10, and 120 details stay quick on a zoomed-out table.
  const long = path.join(path.dirname(file), 'Long set.pdf');
  const m2 = await browser.newPage();
  await m2.setContent(`<style>body{margin:0}@page{size:36in 24in;margin:0}</style>${Array.from({ length: 23 }, (_, i) => sheet(i + 1)).join('')}`);
  await m2.pdf({ path: long, preferCSSPageSize: true });
  await m2.close();
  const d = await P.device(browser, ...P.SIZES.tablet, P.fakeDatabase()), { page } = d;
  await page.setInputFiles('#printFile', long);
  await page.waitForFunction(() => window.vellum.state.sheets.filter((s) => s.rect.set).length === 3, null, { timeout: 180000 });
  assert.deepStrictEqual(await page.evaluate(() => window.vellum.state.sheets.filter((s) => s.rect.set).map((s) => s.rect.set.pages.length)), [10, 10, 3]);
  const ms = await page.evaluate(async () => {
    const v = window.vellum, set = v.state.sheets.find((s) => s.rect.set), page0 = set.rect.set.pages[0];
    for (let i = 0; i < 120; i++) v.state.sheets.push({ id: `many-${i}`, letter: `M${i}`, kind: 'sketch', name: `detail ${i}`, strokes: [], speech: [], takes: [], note: '', win: Object.assign({}, set.win), rect: { x: (i % 12) * 960, y: 3000 + Math.floor(i / 12) * 700, w: 900, h: 600, z: 1, named: true, set: { name: `detail ${i}`, at: 0, pages: [page0] } } });
    v.fit(v.state.sheets.filter((s) => s.rect.set)); v.draw();
    await new Promise((r) => setTimeout(r, 1500));
    const times = [];
    for (let i = 0; i < 10; i++) { v.draw(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); times.push(v.stats().paintMs); }
    return times.sort((a, b) => a - b)[5];
  });
  console.log(`123 prints on the table: ${ms.toFixed(1)} ms a paint`);
  assert.ok(ms < 60, `zoomed out stays quick (${ms} ms)`);
  await P.shooter(process.argv[2])(d, 'tablet-6-many');
  assert.deepStrictEqual(d.errors, []);
  await d.context.close();
  P.ok('long set');
});
