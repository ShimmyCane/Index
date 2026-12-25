// "What I use": counts, the bars, the copy for Claude, turning it off, clearing it, after a reload.
const assert = require('assert');
const { run } = require('./page.js');
run('usage', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size }), { page } = d;
    const times = (id, days) => d.app(([c, n]) => (vellum.usage.report(n || 0).find((r) => r.command === c) || { uses: 0 }).uses, [id, days]);
    await page.locator('#tools [data-command="' + (size === 'phone' ? 'sheet.next' : 'look.fit') + '"]').click();
    await d.app(() => { for (let i = 0; i < 5; i++) vellum.run('look.in'); });
    assert.strictEqual(await times('look.in', 7), 5);
    await d.app(() => vellum.ui.open('usage'));
    const first = page.locator('#panel .uses li').first();
    assert.match(await first.textContent(), /Come closer.*today.*5/);
    assert(await page.locator('#panel').getByText('Not used yet').count());
    await shot(d, size);
    await d.app(() => { window.copied = ''; vellum.ui.copy = (t) => { window.copied = t; }; });
    await page.getByRole('button', { name: 'Copy for Claude' }).click();
    const text = await d.app(() => window.copied);
    assert(/\| Come closer \| Look around \| 5 \|/.test(text) && /Not used: /.test(text), text.slice(0, 400));
    assert(!/Birdfeeder/i.test(text), 'nothing about the project');

    await page.reload();
    await d.ready();
    assert.strictEqual(await times('look.in'), 5, 'kept on this device');
    await d.app(() => vellum.ui.open('usage'));
    await page.locator('#panel').getByRole('button', { name: /What is kept/ }).click();
    const count = page.locator('#panel [data-option="counting"]');
    await count.click();
    await d.app(() => vellum.run('look.in'));
    assert.strictEqual(await times('look.in'), 5, 'off: nothing more is counted');
    await count.click();
    await d.app(() => vellum.run('look.in'));
    assert.strictEqual(await times('look.in'), 6, 'on again, and what was counted is kept');
    await page.getByRole('button', { name: 'Clear the counts' }).click();
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await page.waitForFunction(() => !vellum.usage.rows().length);
    await d.done();
  }
});
