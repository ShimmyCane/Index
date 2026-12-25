// Find: by number, name, a note, words on a sheet; a folded one comes back; tools too; by keys alone. At three sizes.
const assert = require('assert');
const { run } = require('./page.js');
run('find', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size }), { page } = d, sheet = () => d.app(() => vellum.sheet().number), rows = () => page.locator('.found .row b').allTextContents();
    await d.app(() => vellum.doc.change('t', (tx) => {
      const s = vellum.doc.sheets().find((q) => q.number === 'B');
      tx.patch('sheets', s.id, { folded: true, note: 'cedar shingles, two layers' });
      tx.put('items', { id: 'itest', sheet: vellum.doc.sheets().find((q) => q.number === 'C').id, kind: 'text', at: [0, 0], h: 1, text: 'zinc ridge cap' });
    }));
    await page.keyboard.press('Control+f');
    const box = page.locator('input[role="combobox"]');
    await box.waitFor();
    assert((await rows()).length >= 4, 'every sheet before anything is typed');
    await box.fill('front');
    assert.strictEqual((await rows())[0], 'A · Front');
    await box.fill('zinc ridge');
    assert.deepStrictEqual(await rows(), ['C · Plan']);
    await shot(d, size);
    await box.fill('shingles');
    assert.deepStrictEqual(await rows(), ['B · Side']);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => vellum.sheet().number === 'B');
    assert(!(await d.app(() => vellum.sheet().folded)), 'opened again');
    await page.waitForTimeout(700);                        // it is brought into sight
    const [mid] = await d.app(() => { const s = vellum.sheet(), w = s.window; return [vellum.board.toScreen(s, w.u0 + w.w / 2, w.v0 + w.h / 2)]; });
    assert(mid[0] > 0 && mid[1] > 0 && mid[0] < sizes[size].width && mid[1] < sizes[size].height, `in sight, not at ${mid}`);

    await page.locator('#top [data-command="app.find"]').click();
    await box.fill('settings');
    assert((await rows()).includes('Settings'), 'a command is found');
    await box.fill('qqqq');
    assert.deepStrictEqual(await rows(), []);
    await box.fill('');
    await page.keyboard.press('ArrowDown');
    assert.strictEqual(await page.locator('.found [aria-selected="true"]').count(), 1);
    await page.keyboard.press('Escape');
    assert.strictEqual(await box.count(), 0, 'Escape closes it');
    assert.strictEqual(await sheet(), 'B', 'and goes nowhere');
    await d.done();
  }
});
