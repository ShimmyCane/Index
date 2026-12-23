// Browser check of keyboard shortcuts: the standard keys, changing one, and a profile going by the database to a new
// device, which then keeps its own. Run: node tests/smoke_keys.js [screenshot dir]
const assert = require('assert');
const { fakeDatabase, device, draw, show, inUse, signIn, layout, run, SIZES, shooter, ok } = require('./page.js');
const shot = shooter(process.argv[2]);
const tool = (p) => p.evaluate(() => window.vellum.tool());
const down = (p) => p.evaluate(() => window.vellum.shield.isDown());
const row = (p, id) => p.textContent(`#keysList [data-command="${id}"] kbd`);
const open = async (p) => { await p.click('#gear'); await p.click('#keysOpen'); };
const mine = (p) => p.evaluate(() => { const d = window.vellum.keys.device(); return { chosen: d.chosen, name: window.vellum.keys.current().name, keys: window.vellum.keys.current().keys, count: d.list.length }; });

run(async (browser) => {
  for (const [size, [w, h]] of Object.entries(SIZES)) {
    const fake = fakeDatabase(), d = await device(browser, w, h, fake), p = d.page;
    await show(p);
    await draw(d, [[0.2, 0.3], [0.8, 0.3]]);
    // the standard keys
    for (const [key, want] of [['e', 'erase'], ['h', 'hand'], ['v', 'select'], ['t', 'text'], ['d', 'dim'], ['p', 'pencil']]) { await p.keyboard.press(key); assert.strictEqual(await tool(p), want, key); }
    await p.keyboard.press('Control+z');
    assert.strictEqual((await inUse(p)).strokes.length, 0);
    await p.keyboard.press('Control+Shift+Z');
    assert.strictEqual((await inUse(p)).strokes.length, 1);
    await p.keyboard.press('s');
    assert.strictEqual(await down(p), true);
    await p.keyboard.press('s');
    await p.keyboard.press('c');
    assert.ok(await p.isVisible('#chest'));
    await p.keyboard.press('c');
    assert.strictEqual(await p.isVisible('#chest'), false);
    // the panel: from ⚙️, and ? ; nothing runs behind it
    await open(p);
    assert.ok(await p.isVisible('#keysBox') && !(await p.isVisible('#drawer')));
    assert.deepStrictEqual([await row(p, 'tool:pencil'), await row(p, 'tool:shield'), await row(p, 'tool:hb')], ['P', 'S', '—']);
    await p.keyboard.press('e');
    assert.strictEqual(await tool(p), 'pencil');
    await shot(d, `${size}-keys-1`);
    // give the shield another key, one that is in use
    await p.click('[data-command="tool:shield"]');
    assert.strictEqual(await row(p, 'tool:shield'), 'Press a key…');
    await p.keyboard.press('e');
    assert.deepStrictEqual([await row(p, 'tool:shield'), await row(p, 'tool:erase')], ['E', '—']);
    assert.ok((await p.textContent('#keysSays')).includes('It was on Erase'));
    await p.click('[data-command="do:talk"]');
    await p.keyboard.press('Control+w');
    assert.ok((await p.textContent('#keysSays')).includes('belongs to the browser'));
    await p.keyboard.press('Escape');
    assert.deepStrictEqual([await row(p, 'do:talk'), await p.isVisible('#keysBox')], ['R', true], 'Esc stops asking, the panel stays');
    await shot(d, `${size}-keys-2`);
    await p.keyboard.press('Escape');
    assert.strictEqual(await p.isVisible('#keysBox'), false);
    await p.keyboard.press('e');
    assert.deepStrictEqual([await down(p), await tool(p)], [true, 'pencil'], 'E lays the shield now');
    await p.keyboard.press('e');
    await p.keyboard.press('?');
    assert.ok(await p.isVisible('#keysBox'));
    const box = await p.locator('#keysCard').boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= w + 1 && box.y + box.height <= h + 1, 'the panel fits');
    assert.ok(await p.isDisabled('#keysSave'), 'no saving to the database before signing in');
    await p.click('#keysClose');
    // typing in a box is not a command
    if (size === 'laptop') { await p.fill('#rename', 'ep'); await p.press('#rename', 'e'); assert.strictEqual(await down(p), false); await p.locator('#rename').blur(); }
    // the device remembers
    await p.reload();
    await p.waitForFunction(() => window.vellum && window.vellum.table() && window.vellum.keys);
    assert.deepStrictEqual((await mine(p)).keys, { 'tool:erase': [], 'tool:shield': ['E'] });
    assert.deepStrictEqual([d.errors, fake.problems], [[], []]);
    if (size !== 'laptop') { await d.context.close(); ok(`${size}: keys run commands, and a key can be changed`); continue; }

    // Every command runs without breaking the page (Talk needs a microphone, so it is left out)
    const all = await device(browser, w, h, fakeDatabase()), a = all.page;
    await draw(all, [[0.2, 0.3], [0.8, 0.3]]);
    for (const id of await a.evaluate(() => window.VL.keys.GROUPS.flatMap(([, l]) => l.map(([i]) => i)).filter((i) => i !== 'do:talk'))) {
      for (let i = 0; i < 2; i++) { await a.evaluate((id) => window.vellum.command(id), id); await a.waitForTimeout(60); }       // twice: most of them go back
      await a.keyboard.press('Escape');
      assert.deepStrictEqual(all.errors, [], id);
    }
    const before = await a.evaluate(() => window.vellum.state.sheets.length);
    await a.keyboard.press('n');
    assert.strictEqual(await a.evaluate(() => window.vellum.state.sheets.length), before + 1, 'N adds a sheet');
    const was = await a.evaluate(() => window.vellum.state.active);
    await a.keyboard.press('[');
    assert.notStrictEqual(await a.evaluate(() => window.vellum.state.active), was, '[ goes to the sheet before');
    await a.keyboard.press('m');
    assert.ok(await a.evaluate(() => document.body.classList.contains('maxed')), 'M fills the screen');
    await a.keyboard.press('m');
    await a.keyboard.press('i');
    assert.ok(await a.isVisible('#insertMenu'), 'I opens Insert');
    await a.keyboard.press('Escape');
    await all.context.close();
    ok('every shortcut command runs');

    // Save it; a new device takes it once, then keeps its own
    await signIn(p);
    await open(p);
    await p.fill('#keysName', 'Laptop'); await p.press('#keysName', 'Enter');
    assert.deepStrictEqual([(await mine(p)).name, await p.evaluate(() => document.activeElement.id)], ['Laptop', ''], 'Enter keeps the name');
    await p.click('#keysSave');
    await p.waitForFunction(() => /in the database/.test(document.querySelector('#keysSays').textContent));
    await p.click('#keysNew');
    assert.strictEqual(await p.inputValue('#keysName'), 'Keys 2');
    await p.click('#keysDefault');                    // this one is saved, but new devices keep starting with Laptop
    await p.click('#keysStandard');
    await p.click('#keysSave');
    await p.waitForFunction(() => /in the database/.test(document.querySelector('#keysSays').textContent));
    const rows = [...fake.db.vl_key_profiles.values()];
    assert.deepStrictEqual(rows.map((r) => [r.name, !!r.default_at, r.keys]), [['Laptop', true, { 'tool:erase': [], 'tool:shield': ['E'] }], ['Keys 2', false, {}]]);
    const two = await device(browser, w, h, fake), q = two.page;
    assert.deepStrictEqual([(await mine(q)).chosen, (await mine(q)).name], [false, 'My keys']);
    await signIn(q);
    await q.waitForFunction(() => window.vellum.keys.device().chosen);
    assert.deepStrictEqual(await mine(q), { chosen: true, name: 'Laptop', keys: { 'tool:erase': [], 'tool:shield': ['E'] }, count: 2 });
    await open(q);
    await q.click('[data-command="tool:shield"]'); await q.keyboard.press('g');
    await shot(two, `${size}-keys-3`);
    await q.click('#keysClose');
    await q.reload();
    await q.waitForFunction(() => window.vellum && window.vellum.table() && window.vellum.keys);
    await q.waitForTimeout(400);
    assert.deepStrictEqual((await mine(q)).keys, { 'tool:erase': [], 'tool:shield': ['G'] }, 'its own, not the database’s again');
    await open(q);
    await q.click('#keysGet');                        // asked for, the database's copy comes back
    await q.waitForFunction(() => /from the database/.test(document.querySelector('#keysSays').textContent));
    assert.deepStrictEqual([(await mine(q)).keys, (await mine(q)).count], [{ 'tool:erase': [], 'tool:shield': ['E'] }, 2]);
    assert.deepStrictEqual([two.errors, d.errors, fake.problems], [[], [], []]);
    await two.context.close(); await d.context.close();
    ok('a profile saved to the database starts a new device, which then keeps its own');
  }
});
