// What the checker found, so it stays mended: typed words, print sets, the AI panel, versions, an empty table.
// Run: node tests/smoke_checked.js [screenshot dir]
'use strict';
const assert = require('assert');
const { run } = require('./page.js');
run('checked', async ({ open, shot }) => {
  const d = await open(), go = (id) => d.app((p) => window.vellum.session.set({ panel: p }), id);
  const again = async () => { await d.page.waitForTimeout(500); await d.page.reload(); await d.page.waitForFunction(() => document.documentElement.dataset.ready === 'yes'); };
  const sheet = await d.app(async () => { const a = window.vellum; await a.data.newProject('Kite'); const s = a.doc.sheets()[0]; a.session.set({ sheet: s.id }); a.board.fit([s]); await a.data.flush(); return s.id; });

  // words half typed outlast another panel, and a page that closes
  for (const [panel, box] of [['notes', '#noteText'], ['talk', '#say']]) {
    await go(panel); await d.page.fill(box, 'half a thou'); await go('ai'); await go(panel);
    assert.strictEqual(await d.page.inputValue(box), 'half a thou');
    await again(); await go(panel);
    assert.strictEqual(await d.page.inputValue(box), 'half a thou', `${panel} after closing`);
    await d.page.click(panel === 'notes' ? '#panel >> text=Add the note' : '#panel >> text=Add these words');
    await go('ai'); await go(panel);
    assert.strictEqual(await d.page.inputValue(box), '');
  }
  await go('sheet');
  const note = d.page.locator('[aria-label="Note on this sheet"]');
  if (!(await note.isVisible())) await d.page.click('#panel .group button:has-text("Note")');
  await note.pressSequentially('oak'); await again();
  assert.strictEqual(await d.app((q) => window.vellum.doc.sheet(q).note, sheet), 'oak');
  await d.app((q) => { const a = window.vellum, s = a.doc.sheet(q); a.session.set({ sheet: q, panel: null, tool: 'text' }); a.board.fit([s]); }, sheet);
  await d.page.waitForTimeout(600);
  const at = await d.app((q) => { const a = window.vellum, p = a.board.toScreen(a.doc.sheet(q), 0, 0), b = a.board.el.getBoundingClientRect(); return [p[0] + b.left, p[1] + b.top]; }, sheet);
  await d.page.mouse.click(...at); await d.page.keyboard.type('ridge board'); await again();
  assert.deepStrictEqual(await d.app((q) => window.vellum.doc.items(q).map((i) => i.text), sheet), ['ridge board']);

  // a tool's key in the middle of a line keeps it; Undo there takes that line alone
  await d.app((q) => { const a = window.vellum; a.session.set({ sheet: q, tool: 'pencil' }); a.board.fit([a.doc.sheet(q)]); }, sheet);
  await d.page.waitForTimeout(600);
  const lines = () => d.app((q) => window.vellum.doc.items(q).filter((i) => i.kind === 'ink').length, sheet);
  const drag = async (key, dy) => { await d.page.mouse.move(at[0], at[1] + dy); await d.page.mouse.down(); await d.page.mouse.move(at[0] + 60, at[1] + dy, { steps: 5 }); await d.page.keyboard.press(key); await d.page.mouse.up(); };
  await drag('e', 40);
  assert.strictEqual(await lines(), 1);
  await d.app(() => window.vellum.session.set({ tool: 'pencil' }));
  await drag('Control+z', 80);
  assert.strictEqual(await lines(), 1);

  // a reply that is refused says why, in the panel too
  await go('ai');
  const paste = async (ops) => { await d.page.fill('#panel textarea', JSON.stringify({ reply: '', operations: ops })); await d.page.click('#panel >> text=Show the proposals'); await d.page.waitForTimeout(200); };
  const box = (id, z) => ({ op: 'add', id, shape: 'box', name: id, color: 'wood', center: [0, 0, z], size: [4, 4, 1], sheet: 'A' });
  await paste([Object.assign(box('bad', 1), { size: [-1, 4, 1] })]);
  assert.match(await d.page.textContent('#panel .reply'), /Could not build/);
  // versions, and the last accept taken back after the page was closed
  for (const id of ['one', 'two']) { await paste([box(id, id === 'one' ? 1 : 5)]); await d.page.click('#panel >> text=Accept all'); await d.page.waitForTimeout(200); }
  await again(); await go('ai');
  await d.page.click('#panel .group button:has-text("Versions")');
  assert.strictEqual(await d.page.locator('#panel .past').count(), 2);
  await shot(d, 'versions');
  await d.page.click('#panel >> text=Take back the last accept');
  const state = await d.app(() => window.vellum.doc.all('ops').filter((e) => e.op.id === 'one' || e.op.id === 'two').map((e) => [e.op.id, e.status]).sort());
  assert.deepStrictEqual(state, [['one', 'accepted'], ['two', 'proposed']]);
  await d.page.locator('#panel [aria-label^="Refine"]').click();
  assert.strictEqual(await d.app(() => window.vellum.session.get().panel), 'talk');

  // an empty table offers a sheet; a set of prints leaves nothing behind
  await d.app(() => { const a = window.vellum; a.session.set({ panel: null }); a.doc.change('All', (tx) => { for (const s of a.doc.sheets()) tx.remove('sheets', s.id); }); });
  await d.page.waitForTimeout(200); await shot(d, 'empty');
  await d.page.click('.bare-table button');
  assert.strictEqual(await d.app(() => window.vellum.doc.shown().length), 1);
  assert.ok(!(await d.page.isVisible('.bare-table')));
  await d.app(async () => {
    const a = window.vellum, file = new Blob(['x'], { type: 'image/png' });
    a.doc.change('Prints', (tx) => {
      const pages = [1, 2].map((n) => ({ id: `pg${n}`, w: 11, h: 8.5 }));
      tx.put('sheets', window.VL.sheets.make({ id: 'set', number: 'P', kind: 'prints', x: 900, y: 0, set: { name: 'Set', at: 0, pages } }));
      for (const p of pages) window.VL.prints.store(a, tx, 'set', p.id, [['-t', file], ['-s', file], ['', file]]);
    });
    a.session.set({ sheet: 'set' });
    a.doc.change('Trace', (tx) => tx.put('sheets', window.VL.sheets.make({ id: 'tr', number: 'Q', kind: 'sketch', x: 900, y: 0, liesOn: 'set', page: 'pg1' })));
    a.session.set({ sheet: 'tr' });
  });
  await d.page.waitForTimeout(300);
  assert.ok(await d.page.isVisible('#picked [data-command="prints.on"], #picked [data-command="prints.next"], #picked [data-command="prints.forward"]'), 'turning stays on the bar over a trace');
  await d.app(() => window.vellum.session.set({ sheet: 'set' }));
  d.page.waitForSelector('.dialog >> text=Delete').catch(() => {});
  await d.app(() => { window.vellum.run('sheet.delete'); });
  await d.page.locator('button.danger').first().click();
  await d.page.waitForTimeout(200);
  assert.strictEqual(await d.app(() => window.vellum.doc.all('media').length), 0);
  await d.done();

  const p = await open({ size: 'phone' });
  await p.page.setViewportSize({ width: 844, height: 390 }); await p.page.waitForTimeout(400);
  await shot(p, 'sideways');
  const out = await p.app(() => [...document.querySelectorAll('#tools button, #strip button')].filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.height < 44; }).map((b) => b.title || b.textContent));
  assert.deepStrictEqual(out, [], 'all in reach on a phone held sideways');
  await p.done();
});
