// A PDF made here, brought in, turned, traced, scaled, pulled and snipped. Run: node tests/smoke_prints.js [screenshot dir]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const P = require('./page.js');
const leaf = (n) => `<section style="width:10.6in;height:8in;page-break-after:always;font:40px sans-serif;border:3px solid #000;box-sizing:border-box;padding:40px">SHEET ${n}<div style="width:4in;height:3in;border:6px solid #000;margin-top:40px"></div></section>`;
const sheets = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.doc.shown())));
const run = (d, id) => d.app((q) => window.vellum.run(q), id);
const wait = (d, ms) => d.page.waitForTimeout(ms || 400);
async function pdf(browser, file, count, size) {
  const page = await browser.newPage();
  await page.setContent(`<style>body{margin:0}@page{size:${size};margin:0.2in}</style>${Array.from({ length: count }, (_, i) => leaf(i + 1)).join('')}`);
  await page.pdf({ path: file, preferCSSPageSize: true });
  await page.close();
}
// As the button does: the person is asked for a file.
async function bring(d, file, ready) {
  const [chooser] = await Promise.all([d.page.waitForEvent('filechooser'), run(d, 'prints.import')]);
  await chooser.setFiles(file);
  await d.page.waitForFunction(ready, null, { timeout: 180000 });
}
const three = () => window.vellum.doc.sheets().filter((s) => s.set).length >= 1 && !document.querySelector('.reading');

P.run('prints', async ({ browser, open, shot, sizes }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-pdf-')), file = path.join(dir, 'Made up set.pdf');
  await pdf(browser, file, 4, '11in 8.5in');
  for (const size of Object.keys(sizes)) {
    const d = await open({ size, scale: size === 'phone' ? 2 : 1 }), phone = size === 'phone';
    await d.app(() => window.vellum.ui.keep('finger', false));
    await bring(d, file, three);
    await wait(d, 900);
    let list = await sheets(d), set = list.find((s) => s.set);
    assert.strictEqual(set.set.pages.length, 4);
    assert.ok(Math.abs(set.set.pages[0].w - 11) < 0.1 && Math.abs(set.set.pages[0].h - 8.5) < 0.1);
    assert.strictEqual(await d.app(() => window.vellum.doc.all('media').length), 12, 'three pictures for each page');
    await shot(d, `${size}_1_set`);
    if (phone) {                                       // look and turn
      await d.page.click('[data-command="prints.next"]');
      assert.strictEqual((await sheets(d)).find((s) => s.set).set.at, 1);
      await wait(d, 600); await shot(d, `${size}_2_turned`);
      await d.done();
      continue;
    }

    // drawing on a page lays trace over it, and the line is one step of Undo
    await d.app(() => window.vellum.session.set({ tool: 'pencil' }));
    await d.draw(set.id, [[3, 4], [6, 5]], { kind: 'pen' });
    const traces = async () => (await sheets(d)).filter((s) => s.page), lines = (id) => d.app((q) => window.vellum.doc.items(q).length, id);
    let [t] = await traces();
    assert.deepStrictEqual([t.page, t.liesOn, t.number], [set.set.pages[0].id, set.id, `${set.number}1`]);
    assert.strictEqual(await lines(t.id), 1);
    await d.draw(t.id, [[3, 6], [6, 6]], { kind: 'pen' });
    assert.deepStrictEqual([(await traces()).length, await lines(t.id)], [1, 2], 'the same trace takes the next line');
    await shot(d, `${size}_2_trace`);

    // turning hides it; page 2 has its own; coming back shows it
    await run(d, 'prints.next');
    assert.deepStrictEqual(await traces(), []);
    await d.draw(set.id, [[2, 2], [7, 2]], { kind: 'pen' });
    const [t2] = await traces();
    assert.strictEqual(t2.page, set.set.pages[1].id);
    await d.page.keyboard.press('PageUp');
    assert.deepStrictEqual((await traces()).map((s) => s.id), [t.id]);
    assert.strictEqual(await d.app(() => window.vellum.session.get().sheet), t.id, 'still on trace');

    // a scale: the lines stay where they are on the page, and read true
    const before = await d.at(t.id, [await d.app((id) => window.vellum.doc.items(id)[0].pts[0].slice(0, 2), t.id)]);
    await d.app(() => window.VL.prints.scale(window.vellum, 48));
    const pt = await d.app((id) => window.vellum.doc.items(id)[0].pts[0].slice(0, 2), t.id), after = await d.at(t.id, [pt]);
    assert.ok(Math.hypot(before[0][0] - after[0][0], before[0][1] - after[0][1]) < 1, 'the line did not move');
    assert.ok(Math.abs(pt[0] - 3 * 48) < 3);

    // snip two, one after the other
    await run(d, 'prints.snip');
    for (const [n, a, b] of [[1, 0.1, 0.3], [2, 0.4, 0.55]]) {
      const [p, q] = await d.at(set.id, [[a * 11 * 48, a * 8.5 * 48], [b * 11 * 48, b * 8.5 * 48]]);
      await d.page.mouse.move(...p); await d.page.mouse.down(); await d.page.mouse.move(...q, { steps: 4 });
      if (n === 1) await shot(d, `${size}_3_snipping`);
      await d.page.mouse.up();
      await d.page.waitForFunction((want) => window.vellum.doc.sheets().filter((s) => s.snip).length === want, n);
    }
    await d.page.keyboard.press('Escape');
    assert.strictEqual(await d.app(() => window.vellum.session.get().mode), null);
    const cut = (await sheets(d)).find((s) => s.snip);
    assert.ok(Math.abs(cut.set.pages[0].w - 2.2) < 0.05 && cut.set.pages[0].k === 48 && cut.snip.page === set.set.pages[0].id);

    await d.app((id) => window.vellum.session.set({ sheet: id }), set.id);
    const many = (await sheets(d)).length;
    await run(d, 'prints.pull');
    await d.page.waitForFunction((n) => window.vellum.doc.shown().length === n + 1, many);
    const own = await d.app(() => { const s = window.vellum.sheet(); return [s.kind, window.vellum.doc.items(s.id).map((i) => [i.kind, i.w])]; });
    assert.deepStrictEqual(own, ['sketch', [['picture', 11 * 48]]]);
    await d.app(() => window.vellum.board.fit(null)); await wait(d, 1200);
    await shot(d, `${size}_4_all`);

    // it is all there after opening the page again
    await wait(d, 1500);
    await d.page.reload(); await d.ready(); await wait(d, 1200);
    assert.strictEqual((await sheets(d)).filter((s) => s.set).length, 3);
    await d.app(() => window.vellum.board.fit(null)); await wait(d, 1200);
    await shot(d, `${size}_5_again`);
    const white = await d.app((id) => { const v = window.vellum, f = v.board.frame(v.doc.sheet(id)).body, k = devicePixelRatio, q = v.board.el.querySelector('canvas').getContext('2d').getImageData(f.x * k, f.y * k, f.w * k, f.h * k).data; let dark = 0; for (let i = 0; i < q.length; i += 4) if (q[i] + q[i + 1] + q[i + 2] < 400) dark++; return dark; }, set.id);
    assert.ok(white > 50, 'the page is painted from the device');
    await d.done();
  }

  // Cancel leaves nothing behind; what is not a PDF is refused in plain words
  const d = await open({ size: 'ipad' }), long = path.join(dir, 'Long set.pdf'), wrong = path.join(dir, 'wrong.pdf');
  await pdf(browser, long, 23, '36in 24in');
  const n = (await sheets(d)).length;
  const [chooser] = await Promise.all([d.page.waitForEvent('filechooser'), run(d, 'prints.import')]);
  await chooser.setFiles(long);
  await d.page.waitForSelector('.reading progress');
  await shot(d, 'ipad_5_reading');
  await d.page.click('.reading button');
  await d.page.waitForSelector('.reading', { state: 'detached' });
  assert.strictEqual((await sheets(d)).length, n);
  assert.strictEqual(await d.app(() => window.vellum.doc.all('media').length), 0);
  // 23 pages are three stacks
  await bring(d, long, () => window.vellum.doc.sheets().filter((s) => s.set).length === 3 && !document.querySelector('.reading'));
  assert.deepStrictEqual(await d.app(() => window.vellum.doc.sheets().filter((s) => s.set).map((s) => s.set.pages.length)), [10, 10, 3]);
  await d.app(() => window.vellum.board.fit(null)); await wait(d, 1500);
  await shot(d, 'ipad_6_stacks');
  await d.done();
  // dragged onto the page; one step of Undo takes the stack away
  const e = await open({ size: 'pc' }), was = (await sheets(e)).length;
  await e.app((text) => {
    const data = new DataTransfer(), bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    data.items.add(new File([bytes], 'Dropped.pdf', { type: 'application/pdf' }));
    window.vellum.board.el.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true, clientX: 500, clientY: 400 }));
  }, fs.readFileSync(file).toString('base64'));
  await e.page.waitForFunction(three, null, { timeout: 60000 });
  await run(e, 'app.undo');
  assert.strictEqual((await sheets(e)).length, was);
  fs.writeFileSync(wrong, 'this is not a PDF');
  const [c2] = await Promise.all([e.page.waitForEvent('filechooser'), run(e, 'prints.import')]);
  await c2.setFiles(wrong);
  await e.page.waitForFunction(() => /could not be read as a PDF/.test(document.body.textContent));
  await e.context.close();
});
