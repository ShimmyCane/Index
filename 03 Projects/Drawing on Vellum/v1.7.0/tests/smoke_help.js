// Browser check of tutorial mode at three sizes: the ⓘs, their cards, and that asking never presses the thing.
// Run: node tests/smoke_help.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, draw, show, inUse, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const marks = (p) => p.$$eval('#helpLayer .helpI', (l) => l.map((b) => b.getAttribute('aria-label').slice(8, -1)));
const ask = async (p, name) => { await p.click(`#helpLayer [aria-label="What is ${name}?"]`); return p.textContent('#helpCard b'); };
const settle = (p) => p.waitForTimeout(450);

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await show(p);
    await draw(d, [[0.2, 0.3], [0.8, 0.3]]);
    assert.strictEqual((await marks(p)).length, 0, 'none until asked for');
    await p.click('#gear');
    await p.click('#tutorial');
    await settle(p);
    assert.strictEqual(await p.isVisible('#drawer'), false);
    const on = await marks(p);
    for (const name of ['Pencil', 'Move', 'Erase', 'Talk', 'Undo', 'Fit', 'Tools', 'Settings', '＋ Sheet', 'Refresh', 'The sheet’s top bar']) assert.ok(on.includes(name), `an ⓘ for ${name}`);
    await shot(d, `${size}-help-1`);
    // Asking about Undo does not undo, and about Tools does not open the chest
    const lines = (await inUse(p)).strokes.length;
    assert.strictEqual(await ask(p, 'Undo'), 'Undo');
    assert.ok((await p.textContent('#helpCard p')).length > 20);
    assert.strictEqual((await inUse(p)).strokes.length, lines);
    const card = await p.locator('#helpCard').boundingBox();
    assert.ok(card.x >= 0 && card.y >= 0 && card.x + card.width <= w + 1 && card.y + card.height <= h + 1, 'the card is on the screen');
    await shot(d, `${size}-help-2`);
    await p.click('#helpGot');
    await ask(p, 'Tools');
    assert.strictEqual(await p.isVisible('#chest'), false);
    await p.click('#helpGot');
    // In the toolchest: tapping an ⓘ leaves it open
    await p.click('#chestOpen');
    await p.click('[data-drawer="Erasers"]');
    await settle(p);
    assert.strictEqual(await ask(p, 'Erasing shield'), 'Erasing shield');
    assert.ok(await p.isVisible('#chest'), 'the chest stays open');
    assert.strictEqual(await p.evaluate(() => window.vellum.shield.isDown()), false, 'and nothing was picked');
    await shot(d, `${size}-help-3`);
    await p.click('#helpGot');
    await p.click('#chestClose');
    // In ⚙️
    await p.click('#gear');
    await settle(p);
    for (const name of ['Shade the back', 'Rain test', 'Sag test']) assert.ok((await marks(p)).includes(name), `an ⓘ for ${name}`);
    await p.click('#closeDrawer');
    // It is remembered, and its own pill turns it off
    await p.reload();
    await p.waitForFunction(() => window.vellum && window.vellum.table() && window.vellum.help.on());
    await settle(p);
    assert.ok((await marks(p)).length > 8);
    await p.click('#helpPill');
    assert.deepStrictEqual([(await marks(p)).length, await p.isVisible('#helpPill'), await p.evaluate(() => [!!window.vellum.prefs.help, document.querySelector('#tutorial').checked])], [0, false, [false, false]]);
    // Every #id a tip points at is on the page or made by a script
    const lost = await p.evaluate(async () => {
      const code = (await Promise.all([...document.scripts].filter((s) => /js\//.test(s.src) && !/help\.js/.test(s.src)).map((s) => new Promise((done) => { const x = new XMLHttpRequest(); x.open('GET', s.src); x.onload = () => done(x.responseText); x.onerror = () => done(''); x.send(); })))).join('');
      return window.VL.help.TIPS.flatMap(([sel]) => [...sel.matchAll(/#([A-Za-z][\w-]*)/g)].map((m) => m[1])).filter((id) => !document.getElementById(id) && code && !code.includes(id));
    });
    assert.deepStrictEqual(lost, []);
    assert.deepStrictEqual([d.errors.filter((e) => !/XMLHttpRequest|CORS|Failed to load/.test(e)), fake.problems], [[], []]);
    await d.context.close();
    ok(`${size}: tutorial mode explains without pressing, and turns off`);
  }));
});
