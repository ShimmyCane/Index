// Pictures: from a file, pasted and dropped; made smaller, without where a photo was taken; width, order, removing, undo,
// after a reload; tracing over one; a sketch detail at true size. All pictures here are made by the test.
const assert = require('assert');
const { run, sizes, fakeDatabase } = require('./page.js');

// A picture of w by h, as bytes. A JPEG gets a block of "where it was taken".
async function made(page, type, w, h) {
  const bytes = Buffer.from(await page.evaluate(async ([t, W, H]) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
    x.fillStyle = '#d88'; x.fillRect(0, 0, W, H); x.fillStyle = '#48a'; x.fillRect(W / 4, H / 4, W / 2, H / 2);
    return c.toDataURL(t).split(',')[1];
  }, [type, w, h]), 'base64');
  if (type !== 'image/jpeg') return bytes;
  const where = Buffer.from('Exif\0\0GPS-SECRET-PLACE');
  return Buffer.concat([bytes.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, where.length + 2]), where, bytes.subarray(2)]);
}
const hand = (page, how, bytes, name, type, at) => page.evaluate(([what, b64, n, t, p]) => {
  const data = new DataTransfer();
  data.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], n, { type: t }));
  const o = { bubbles: true, cancelable: true };
  if (what === 'paste') document.body.dispatchEvent(new ClipboardEvent('paste', Object.assign(o, { clipboardData: data })));
  else document.elementFromPoint(...p).dispatchEvent(new DragEvent('drop', Object.assign(o, { dataTransfer: data, clientX: p[0], clientY: p[1] })));
}, [how, bytes.toString('base64'), name, type, at]);

run('pictures', async ({ open, shot }) => {
  for (const size of ['pc', 'ipad']) {
    const d = await open({ size }), { page } = d;
    const pics = () => d.app(() => vellum.doc.sheets().flatMap((s) => vellum.doc.items(s.id).filter((i) => i.kind === 'picture').map((i) => Object.assign({ on: s.number }, i))));
    const wait = (n) => page.waitForFunction((k) => vellum.doc.sheets().flatMap((s) => vellum.doc.items(s.id)).filter((i) => i.kind === 'picture').length === k, n);

    // from a file: a large photo
    const photo = await made(page, 'image/jpeg', 3000, 1500);
    const [choose] = await Promise.all([page.waitForEvent('filechooser'), d.app(() => { vellum.run('picture.insert'); })]);
    await choose.setFiles({ name: 'porch.jpg', mimeType: 'image/jpeg', buffer: photo });
    await wait(1);
    const [p] = await pics();
    assert.strictEqual(p.on, 'A');
    assert.strictEqual(p.name, 'porch');
    assert(Math.abs(p.w / p.h - 2) < 0.01, 'its shape is kept');
    const kept = await d.app(async (id) => {
      const got = await vellum.data.media.get(id), blob = got instanceof Blob ? got : await (await fetch(got.url || got)).blob(), img = await createImageBitmap(blob);
      return { w: img.width, h: img.height, text: new TextDecoder('latin1').decode(await blob.arrayBuffer()).includes('GPS-SECRET') };
    }, p.media);
    assert.deepStrictEqual(kept, { w: 2000, h: 1000, text: false }, 'smaller, and the place is gone');
    assert.deepStrictEqual(await d.app(() => vellum.session.get().items.length), 1, 'picked');
    await page.waitForTimeout(500);
    await shot(d, `${size}_picked`);

    // its width and strength, on the bar or under More
    const press = async (id) => {
      const b = page.locator(`#picked [data-command="${id}"]`);
      if (!(await b.isVisible())) { await page.locator('#picked .more').click(); await page.locator(`#over [data-command="${id}"]`).click(); } else await b.click();
    };
    await press('picture.look');
    const width = page.locator('[data-option="width"] input');
    await width.fill('10"');
    await width.press('Enter');
    await page.locator('[data-option="fade"] input').fill('40');
    const [q] = await pics();
    assert.deepStrictEqual([q.w, Math.round(q.h * 100) / 100, q.opacity], [10, 5, 0.4]);
    await shot(d, `${size}_width`);
    await page.keyboard.press('Escape');

    // pasted, then dropped on sheet B
    await hand(page, 'paste', await made(page, 'image/png', 400, 300), 'image.png', 'image/png');
    await wait(2);
    const b = await d.app(() => vellum.doc.sheets().find((s) => s.number === 'B').id), mid = await d.app((id) => { const w = vellum.doc.sheet(id).window; return [w.u0 + w.w / 2, w.v0 + w.h / 2]; }, b);
    const [at] = await d.at(b, [mid]);
    await hand(page, 'drop', await made(page, 'image/png', 200, 200), 'moss.png', 'image/png', at);
    await wait(3);
    const dropped = (await pics()).find((i) => i.name === 'moss');
    assert.strictEqual(dropped.on, 'B');
    assert(Math.abs(dropped.u + dropped.w / 2 - mid[0]) < 0.6 && Math.abs(dropped.v + dropped.h / 2 - mid[1]) < 0.6, 'where it was dropped');

    // order of the two on A
    const two = (await pics()).filter((i) => i.on === 'A').sort((x, y) => (x.z || 0) - (y.z || 0));
    await d.app((i) => vellum.session.set({ sheet: i.sheet, items: [i.id] }), two[1]);
    await d.app(() => vellum.run('item.back'));
    const after = (await pics()).filter((i) => i.on === 'A').sort((x, y) => (x.z || 0) - (y.z || 0));
    assert.strictEqual(after[0].id, two[1].id, 'it went under');

    // removed, and back; one press of the key
    await page.waitForTimeout(100);
    await page.keyboard.press('Delete');
    await wait(2);
    assert.strictEqual(await d.app((m) => vellum.doc.all('media').some((r) => r.id === m), two[1].media), false, 'its file goes with it');
    await d.app(() => vellum.run('app.undo'));
    await wait(3);
    await page.waitForTimeout(400);
    await page.reload();
    await d.ready();
    assert.strictEqual((await pics()).length, 3, 'kept');
    assert(await d.app(async (m) => !!(await vellum.data.media.get(m)), two[1].media), 'the file too');

    // to trace: a sheet for the picture, the one in use over it
    const [under] = await Promise.all([page.waitForEvent('filechooser'), d.app(() => { vellum.session.set({ sheet: vellum.doc.sheets().find((s) => s.number === 'C').id }); vellum.run('picture.underlay'); })]);
    await under.setFiles({ name: 'survey.png', mimeType: 'image/png', buffer: await made(page, 'image/png', 900, 600) });
    await wait(4);
    assert.strictEqual(await d.app(() => VL.sheets.stack(vellum.doc.sheets(), vellum.sheet()).length), 2, 'one over the other');
    await page.waitForTimeout(500);
    await shot(d, `${size}_underlay`);

    // what is not a picture is said, not failed
    await d.app(() => { window.said = []; const t = vellum.toast; vellum.toast = (x) => { window.said.push(x); t(x); }; });
    const [bad] = await Promise.all([page.waitForEvent('filechooser'), d.app(() => { vellum.run('picture.insert'); })]);
    await bad.setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('words') });
    await page.waitForFunction(() => window.said.length);
    assert.strictEqual((await pics()).length, 4);
    await d.done();
  }

  // the library: a detail drawn at 3" = 1'-0", 12 inches wide in truth
  const row = { id: 'd1', name: 'Test jamb', scale: '3" = 1\'-0"', tags: ['wood'], updated_at: '2026-01-01T00:00:00Z', items: [
    { kind: 'line', pts: [[0, 0], [12, 0]], weight: 'w3' }, { kind: 'rect', x: 0, y: 0, w: 12, h: 6 }, { kind: 'note', at: [3, 8], text: 'cedar' }] };
  const d = await open({ size: 'pc', signedIn: true, database: fakeDatabase({ sketch_details: [row] }) }), { page } = d;
  await d.app(() => { vellum.run('detail.insert'); });
  await page.locator('.details .detail').first().click();
  await page.waitForFunction(() => vellum.session.get().items.length > 0);
  const got = await d.app(() => vellum.picked().items.map((i) => Object.assign({}, i)));
  assert.strictEqual(new Set(got.map((i) => i.group)).size, 1, 'one group');
  const line = got.find((i) => i.kind === 'line'), box = got.find((i) => i.kind === 'rect');
  assert(line && Math.abs(line.b[0] - line.a[0] - 12) < 1e-6, 'true size');
  assert.deepStrictEqual([box.w, box.h], [12, 6]);
  assert(got.some((i) => i.kind === 'text' && i.text === 'cedar'));
  await page.waitForTimeout(400);
  await shot(d, 'pc_detail');
  await d.app(() => vellum.run('app.undo'));
  assert.strictEqual(await d.app(() => vellum.items().length), 0, 'one Undo takes it all away');
  await d.done();
});
