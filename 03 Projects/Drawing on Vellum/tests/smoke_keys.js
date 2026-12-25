// Shortcuts in the page: a key picks a tool, a key can be changed, a set is kept and changed back; typing is left alone.
const assert = require('assert');
const { run } = require('./page.js');
run('keys', async ({ open, shot }) => {
  for (const size of ['pc', 'ipad']) {
    const d = await open({ size }), { page } = d, key = (k) => page.keyboard.press(k), now = () => d.app(() => vellum.session.get());
    await key('v');
    const tools = await d.app(() => VL.commands.tools().map((t) => [t.id, (t.keys || [])[0]]));
    for (const [id, k] of tools) if (k) { await key(k.replace('Ctrl', 'Control')); assert.strictEqual((await now()).tool, id, `${k} is ${id}`); }

    // no standard key belongs to two that can be used at the same time
    const twice = await d.app(() => {
      const by = {}, out = [];
      for (const t of VL.things.all(vellum)) if (t.can()) for (const k of t.keys) (by[k] = by[k] || []).push(t.id);
      for (const k in by) if (by[k].length > 1) out.push(`${k}: ${by[k].join(', ')}`);
      return out;
    });
    assert.deepStrictEqual(twice, []);

    // a line, undo by key, and again
    const s = await d.app(() => vellum.sheet().id), count = () => d.app((id) => vellum.doc.items(id).length, s);
    await d.app((id) => vellum.doc.change('Draw', (tx) => tx.put('items', { id: 'k1', sheet: id, kind: 'line', a: [0, 0], b: [4, 4] })), s);
    assert.strictEqual(await count(), 1);
    await key('Control+z');
    assert.strictEqual(await count(), 0, 'undone');
    await key('Control+Shift+z');
    assert.strictEqual(await count(), 1, 'done again');

    // another key for Find
    await key('?');
    assert.strictEqual((await now()).panel, 'keys');
    await page.locator('[data-key="app.find"]').click();
    await key('Control+r');
    await page.waitForFunction(() => /fixed/.test(document.querySelector('#panel .said1').textContent));   // a key of the browser is not given away
    await key('j');
    await page.waitForFunction(() => /J is now Find/.test(document.querySelector('#panel .said1').textContent));
    await shot(d, size);
    await key('Escape');
    assert.strictEqual((await now()).panel, null, 'Escape closes the panel');
    await key('Control+f');
    assert.strictEqual(await page.locator('#found').count(), 0, 'the old key is free');
    await key('j');
    await page.locator('#found').waitFor();
    // while typing, letters are letters
    const tool = (await now()).tool;
    await page.keyboard.type('mebj');
    assert.strictEqual(await page.locator('input[role="combobox"]').inputValue(), 'mebj');
    assert.strictEqual((await now()).tool, tool);
    await key('Escape');

    await page.reload();
    await d.ready();
    await key('j');
    await page.locator('#found').waitFor();              // kept after a reload
    await key('Escape');
    await d.app(() => vellum.ui.open('keys'));
    await page.locator('#panel [data-option="profile"] button').first().click();
    await page.getByText('Standard', { exact: true }).click();
    await key('Escape');
    await key('Control+f');
    await page.locator('#found').waitFor();              // the standard keys again
    await key('Escape');

    // one of my own on the side, by its number
    await d.app(() => vellum.ui.own.toggle('app.keys'));
    await key('1');
    assert.strictEqual((await now()).panel, 'keys', '1 is the first of mine');
    await key('Escape');
    const cam = await d.app(() => vellum.board.camera());
    await d.app(() => vellum.session.set({ items: [] }));
    await key('ArrowRight');
    assert((await d.app(() => vellum.board.camera())).x > cam.x, 'the arrows move the table');
    await d.done();
  }
});
