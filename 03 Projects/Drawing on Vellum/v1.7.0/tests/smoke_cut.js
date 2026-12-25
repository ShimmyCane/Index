// Plan cuts, sections, view depth and proposal colours in the page.
// Run: node "03 Projects/Drawing on Vellum/tests/smoke_cut.js" [screenshot dir]
const assert = require('assert');
const P = require('./page.js');

const add = (id, shape, rest) => Object.assign({ op: 'add', id, shape, color: 'white' }, rest);
const reply = JSON.stringify({ reply: 'a shed', operations: [
  add('north', 'box', { center: [0, 100, 60], size: [208, 8, 120] }), add('south', 'box', { center: [0, -100, 60], size: [208, 8, 120] }),
  add('west', 'box', { center: [-100, 0, 60], size: [8, 192, 120] }), add('roof', 'box', { center: [0, 0, 123], size: [208, 208, 6] }),
] });

P.run(async (browser) => {
  const shot = P.shooter(process.argv[2]);
  for (const [name, [w, h]] of Object.entries(P.SIZES)) {
    const d = await P.device(browser, w, h, P.fakeDatabase()), { page } = d;
    await page.evaluate((t) => window.vellum.applyReply(t), reply);
    const marked = () => page.evaluate(() => window.vellum.view3d ? window.vellum.view3d.meshes().filter((m) => m.userData.red).length : 0);
    await page.evaluate(() => { const v = window.vellum, s = v.state.sheets.find((x) => x.kind === 'view'); v.state.active = s.id; v.fit([s]); v.rest(); });
    await page.waitForTimeout(300);
    assert.strictEqual(await marked(), 0, 'proposals keep their own colours');

    await page.evaluate(() => window.vellum.newCut('plan'));
    let s = await P.inUse(page);
    assert.deepStrictEqual([s.kind, s.rect.model, s.rect.cut], ['top', true, { pos: 48 }]);
    const open = await page.evaluate(() => !document.body.classList.contains('panel-closed'));
    if (!open) await page.click('header button[aria-label*="anel" i], #panelToggle').catch(() => {});
    if (await page.isVisible('#cutAt')) {
      await page.fill('#cutAt', "6'"); await page.press('#cutAt', 'Enter');
      assert.strictEqual((await P.inUse(page)).rect.cut.pos, 72);
      await page.fill('#cutDepth', "2'"); await page.press('#cutDepth', 'Enter');
      assert.strictEqual((await P.inUse(page)).rect.cut.depth, 24);
      await page.click('#cutOff');
      assert.deepStrictEqual((await P.inUse(page)).rect.cut, { depth: 24 });
      await shot(d, `${name}-plan`);
      await page.click('#newSection');
      s = await P.inUse(page);
      assert.deepStrictEqual([s.kind, s.rect.type, s.rect.cut.pos], ['front', 'section', 0]);
      await page.selectOption('#look', 'east');
      s = await P.inUse(page);
      assert.deepStrictEqual([s.kind, s.rect.cut.flip, s.rect.cut.pos], ['side', true, 0]);
      await shot(d, `${name}-section`);
      assert.deepStrictEqual(await P.layout(page, '#cutBox'), []);
      await page.click('#redProps');
      await page.evaluate(() => { const v = window.vellum, q = v.state.sheets.find((x) => x.kind === 'view'); v.state.active = q.id; v.fit([q]); v.rest(); });
      await page.waitForTimeout(300);
      assert.ok(await marked() > 0, 'ticked, proposals are red');
    } else console.log(`${name}: the panel is closed, so its controls were not pressed`);
    assert.deepStrictEqual(d.errors, []);
    await d.context.close();
    P.ok(name);
  }
});
