// Tutorial mode explains and presses nothing; the first visit's steps; the version log is reached.
const assert = require('assert');
const { run, PAGE } = require('./page.js');
run('help', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size }), { page } = d, card = page.locator('.explain');
    assert.strictEqual(await page.locator('.welcome').count(), 0, 'a test is not a new visitor');
    await d.app(() => vellum.run('app.help'));
    const all = await d.app(() => [...document.querySelectorAll('#tools button, #strip button, #top button')].filter((b) => b.checkVisibility()).length);
    const before = await d.app(() => JSON.stringify(vellum.session.get()));
    for (let i = 0; i < all; i++) {
      const b = page.locator('#tools button:visible, #strip button:visible, #top button:visible').nth(i), name = await b.getAttribute('data-command');
      await b.click({ force: true });
      assert.strictEqual(await card.count(), 1, `one card for ${name || i}`);
      assert((await card.locator('p').textContent()).length > 12, `words for ${name || i}`);
      const r = await card.boundingBox();
      assert(r.x >= 0 && r.y >= 0 && r.x + r.width <= sizes[size].width + 1 && r.y + r.height <= sizes[size].height + 1, `the card of ${name || i} is on the page`);
    }
    assert.strictEqual(await d.app(() => JSON.stringify(vellum.session.get())), before, 'nothing was pressed');
    await shot(d, `${size}_tutorial`);
    await page.locator('.tutorial button').click();
    assert.strictEqual(await card.count(), 0);
    await page.locator('#tools [data-command="talk"]').waitFor();
    // every command, tool and panel says what it does, plainly
    assert.deepStrictEqual(await d.app(() => VL.commands.list().concat(VL.commands.tools()).filter((c) => c.help.length < 12 || /!|\bplease\b/i.test(c.help) || !/[.]$/.test(c.help)).map((c) => c.id)), []);
    await d.done();

    // someone new
    const n = await open({ size, url: `${PAGE}?welcome` }), w = n.page.locator('.welcome');
    await w.waitFor({ timeout: 5000 });
    for (let i = 0; i < 8 && await w.count(); i++) {
      await n.page.waitForTimeout(500);
      await shot(n, `${size}_welcome${i + 1}`);
      const r = await w.boundingBox();
      assert(r.x >= 0 && r.y >= 0 && r.x + r.width <= sizes[size].width + 1 && r.y + r.height <= sizes[size].height + 1, `step ${i + 1} is on the page`);
      await w.locator('.btn.main').click();
    }
    assert.strictEqual(await w.count(), 0, 'it ends');
    await n.page.reload();
    await n.ready();
    await n.page.waitForTimeout(400);
    assert.strictEqual(await w.count(), 0, 'and does not come again');
    await n.done();
  }
});
